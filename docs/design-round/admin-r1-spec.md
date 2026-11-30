# Admin, Round 1: where everything lives (Intent's spec)

> **Status (2026-11-22): for the user's review in the screenshot story.** Phone first, at 390. Built on
> [admin-audit.md](admin-audit.md) (the direction, §6's organization and the 18 decisions) and its papers: D numbers are
> [desk-r0-audit.md](desk-r0-audit.md)'s, O [admin-audit-outside.md](admin-audit-outside.md)'s, N
> [admin-audit-needs.md](admin-audit-needs.md)'s, T [admin-audit-tasks.md](admin-audit-tasks.md)'s. Round 0's first-view
> requirements R1–R5 ([desk-r0-first-view.md](desk-r0-first-view.md)) hold, apart from width.

## 1. The job

Admin is where the site's owner keeps the site running without watching it. The research bot settles results and the site runs
its own jobs, so admin is for what they can't do: see what needs a person, do it in a tap or two, set up what's next, and look
anything up. It's used on a phone more often than not, often on an episode night, by someone who also plays in the couch's games
and may not have watched yet.

The visits, by how often they happen (audit §1):
1. **Check in:** does anything need me? Most visits, every episode night. The answer has to be on the first view, and "nothing"
   has to be believable.
2. **Decide what the bot couldn't settle.** A few times a season, on episode nights.
3. **Let people in** (sign-ups come in waves), and **read what players sent**.
4. **Look someone or something up:** a person, a couch, a game by its join code; sign in as them; reset a password.
5. **Set up a show or a season:** rulebook, cast, schedule, games, the bot's runs.
6. **Keep the bot running:** is it up, research now, settle again, the catch-up, which AI.
7. **Rarely:** a site setting, a tool (preview as a player, the engine lab).

## 2. The situations every page is judged on

| # | Situation | What the owner needs first |
| --- | --- | --- |
| S1 | **A quiet week** | "Nothing needs you", with its proof: when the bot last ran and what it settled |
| S2 | **An episode night with a split** | The episode the bot couldn't settle, both answers side by side, one decision, Undo; no names before they've watched |
| S3 | **The bot is down** | Said first, before anything else, with what's waiting on it and what to do meanwhile |
| S4 | **A new show to set up** | Add it, then the season's list of what's left: rulebook, cast, schedule, games, research |
| S5 | **A sign-up wave** | Who's waiting, approve them all or one by one |
| S6 | **A finale, then a late correction** | Settle the season again, seeing what it would move before it does |
| S7 | **A game that needs the site** | Nobody runs it, or it should be archived or brought back; its settings, read without opening the player app |
| S8 | **Someone needs help** | Their report, their page, sign in as them, a new password |

**Lenses** each page is checked through: spoilers (the owner hasn't watched); a long season (up to 30 episodes); scale (hundreds of
people now, a sports roster of about 2,500 by January, N56); a busy night (ten or more things waiting).

## 3. Admin and game making: two places, two names, two looks

The direction's rule: a game's maker runs one game for their couch; admin runs the site. Admin can reach into any game, but never
looks like, or is named like, the maker's tools.

| | **Admin** | **Manage this game** |
| --- | --- | --- |
| Who | the site's owner (any site admin) | a game's Commissioner and its Helpers |
| What for | the whole site: every couch, game, show and person | one game, for its couch |
| Its doors | your picture → **Admin**; the admin push; a show's ⋯ **This season in Admin**; a game's ⋯ **This game in Admin** (site admins only) | the gear on a game's bar |
| Its name | **Admin**, on every page's header | **Manage this game**, its sheet's title |
| Its look | admin's own frame: a full page under admin's mark (the clapper stripes on the top edge); Admin home spells ADMIN out, a deeper page has Back on the left and the clapperboard (Admin home) beside Close (back to the app) on the right; no show bar, no tab bar, no show art | a sheet over the game, inside the show, under the game's bar and art |
| Its verbs | literal and site-level: Approve, Archive, Bring back, Settle again, Make someone else the Commissioner, Change | the game's: the lock, waivers, pace, rules, Who's playing |

**Where they meet.** Admin's game page shows a game's settings **read-only, in How it plays' words**. To change one, **Change its
settings** opens that game's Manage this game **under the admin bar** ("Admin · changing Lineup League for ZT Survivor 51 · alex
runs it", Done → back to Admin). The bar carries admin's mark, so the maker's tool is visibly borrowed, never entered as if it were
the maker. Every change made there is logged in the game's Recent changes as the site's, and its players are told as they would be
for a Commissioner's change.

**Admin's mark** is on every admin page and on every bar admin lays over the app (the admin bar in Manage this game, Preview as a
player, Sign in as). The maker's tools and the player app never carry it. Its form is Impeccable's call; the requirement is that a
screenshot of any admin surface can't be mistaken for a player's or a maker's.

**Words kept apart.** Admin never names its own controls with the maker's words: no "Manage" (so the audit's "Manage season" is
not used: a season's parts are listed under **Setup**), no "Backstage". The maker's tools never say "Admin".

## 4. The organization

### One home and six sections

The six sections are the owner's own six groups, in the owner's order (the direction, 2026-11-22):

| Section | What's inside | Its line on Admin home, for example |
| --- | --- | --- |
| **Research bot** (results and the bot) | the bot's status, the seasons it researches, recent runs, its settings (default schedule, second look and final results, which AI, when answers disagree), Settle again, the catch-up | 3 seasons · next run Wed 11 PM |
| **Shows and seasons** (with cast, schedules and rulebooks) | Add a show; seasons by On air · Setting up · Over; every show; the rulebook library | 2 on air · 1 setting up |
| **People and sign-ups** | Waiting (Approve all) · Everyone · Admins · Can't sign in | 2 waiting to join · 214 in all |
| **Couches and games** | the two lists, searchable by name or join code | 31 couches · 58 games · 1 nobody runs |
| **Reports** | Open · Done | 1 open |
| **Site settings** (the site's switches and its health) | Health, Sign-up approval, Game previews, Change history, Site switches, Tools | Every job ran on time · sign-ups need your OK |

Every list is one tap from Admin home and every page two; any control is three taps away, and Search reaches anything in one tap
and some typing.

**Why six, not §6's seven.** Rulebooks join Shows and seasons: a season's rulebook is edited from its season, a starting point is
picked when a show is added, and a player's rulebook to review arrives as a Needs you row that opens it directly. A seventh row for
the library would sit on Admin home for a visit that happens a few times a season.

### Search

At the top of Admin home. It finds:
- **things:** people (name, username, email), couches, games (name or join code), shows, seasons, episodes ("S51 E10"), cast
  members, reports, rulebooks;
- **admin's own settings and actions**, by their words and their synonyms, opening the page at that control: "sign-ups",
  "approve", "settle", "bot", "AI", "codex", "preview", "history", "flags", "switch", "password", "owner".

Tapping the field opens Search full screen with **Recently opened** (the last six things) under the field. Results come grouped by
kind; a setting or action that matches comes first. No results: the words "Nothing called 'zt surv'", then the six sections as
ways to browse.

A section's own list has its own field, which searches that list only.

## 5. The pages, top to bottom

Every page follows one order:
1. what it is and how it stands;
2. anything on it that needs you;
3. what you came for;
4. what's related;
5. **Delete**, last, named, once (only on the thing's own page).

Edits open in a sheet. A page that's long at 390 keeps what you came for in its first view and folds the rest.

### Admin home

1. **The header:** admin's mark and **Admin**; **Close** (back to the app). No Back: home is the top.
2. **Search.**
3. **The answer.**
   - The heading is the answer: **"4 things need you"**, or **"Nothing needs you"**.
   - Under it, one line of proof about the bot, in both states: "Research bot ran 11:02 PM · settled 11 of 12 results on Episode
     10". It opens the Research bot.
   - **The bot down** replaces that line with the alarm and becomes the first row: "The research bot isn't answering · last answer
     9:14 PM · Episode 10's results wait on it". The heading counts it.
4. **What needs you:** up to five rows, most urgent first, then "All 7". Each row: what kind it is, what it is, one line of why
   now, and its one action. Every row opens straight to its decision.
5. **This week:** up to three episodes, each with where it stands: "Tonight · Ep 10 · aired 8 PM · early results · final at
   noon", "Thu · ZT Traitors 5 · Ep 6 · 9 PM · the bot asks at 12 AM". A row opens its episode. It never repeats a Needs you row
   (a split is said once, in the row above).
6. **The six sections,** each a row with its live line.

**Needs you, by urgency** (one row per need; a kind with several of a thing is one row):

| Kind | The row says | Its action | Opens |
| --- | --- | --- | --- |
| The bot down | The research bot isn't answering · last answer 9:14 PM | See the bot | Research bot |
| A result the bot couldn't settle | ZT Survivor 51 · Episode 10 · 1 result split · out of the games until decided | Decide | the episode, at the split |
| A catch-up held or stopped | The catch-up is held · 4 seasons wait / ZT Traitors 5's catch-up stopped at Episode 3 | Release / Try again | Research bot › Catch-up |
| A scheduled job that didn't run | The hourly job hasn't run since 2 PM · reminders and waivers wait | See health | Site settings › Health |
| A dated chore | Trivia and bingo ask Codex, which stops when the ChatGPT Plus trial ends | Move them | Research bot › Which AI |

*(Every section page's "Needs you here" is this same list, filtered: anything yellow on a section page is on Admin home too.)*
| Sign-ups | 2 people want to join · zt_new_one, zt_new_two | Review | People › Waiting |
| A report | jordan: "My lineup didn't save…" · 2 h ago | Read | the report |
| A couch nobody runs | Nobody runs ZT Extra's game · alex stepped down | Choose | the couch, at Make someone the Commissioner |
| A show stuck getting ready (N23) | ZT Below Deck 13 stopped getting ready · its cast | Try again | the show |
| A season airing with no schedule | ZT Traitors 5 is airing with no schedule | Set it | the season's Schedule |
| A rulebook to review | A player made a rulebook for ZT The Floor 2 | Review | the rulebook |
| Cast changes to send | ZT Survivor 51's cast changed · 1 new person | Review | the season's Cast |

Out of Needs you (each is shown where it lives, with nothing to do): a sports game with no stats yet (retried on its own, D26: on
the season); a phase start research has answered (decision 13: it stands, with Change on the season); a split the bot will look at
again (This week says when).

### Research bot

1. **Status**, each machine a line: "Cloud VM · up · last answer 11:02 PM · ChatGPT", "Home PC · up · standing by". The bot clock:
   "Next run Wed 11:00 PM (ZT Survivor 51, Full results)". Down: the line says so first, when it was last up, and what's waiting.
2. **Needs you here:** the bot's own rows (a held catch-up, the Codex chore).
3. **Seasons it researches:** each with its switch (automatic research on or off) and its next run; a season over has no switch.
   A row opens the season's Research.
4. **Recent runs** across every season: the last five ("Full results · ZT Survivor 51 Ep 10 · 11:02 PM · 12 results"), then All.
5. **Settings:** Default schedule · Second look and final results ("final at noon the day after") · Which AI (one default, then
   each kind of run where it differs) · When answers disagree ("The bot looks again an hour later", on; an emergency stop).
6. **Actions**, below the fold, each holding and naming its reach: **Settle again** (choose every season or one; what it would
   move first), **Catch-up** (Start for a season · Try again · Release the hold). The scripts that stay scripts are named under
   them, read-only (loading a rehearsal's answers: `scripts/catch-up-load.js load`).

### Shows and seasons

1. **Add a show** (the page's one primary action).
2. **Seasons**, by On air · Setting up · Over (a segmented filter, On air first): each row the season, where it stands ("Ep 10 of
   13 · next Wed") or what's left ("Schedule next").
3. **Every show** (12), a row each, with Archived and Added by name as filters.
4. **Rulebook library:** Starting points · Made by players (to review first) · Drafts.

### People and sign-ups

1. **Waiting** first when anyone is: their rows (name, when, "signed up without an invite"), each with Approve, and **Approve all
   2** on the heading. A line under it says the rule and links to it: "Sign-up approval: you OK each one · Change".
2. The list's own search ("Name, username or email") and filters: Everyone · Waiting · Admins · Can't sign in; sort.
3. The list, 25 at a time.

### Couches and games

1. Search by name or join code (a join code jumps straight to its game).
2. **Needs you here:** "Nobody runs ZT Extra's game".
3. **Couches | Games** as a two-way switch; each list with its filters (Couches: All · Nobody runs it · New this month · Deleted.
   Games: Playing · Nobody runs it · Ended · Archived · Deleted).

### Reports

Open · Done. A row: who sent it, when, its first line, and the game it came from.

### Site settings

1. **Health:** one line first ("Every job ran on time"), then each job and its last run: the hourly job (reminders, waivers,
   sports finals), the bot clock, the TV listings, the preview service's month. A late job is red-flagged here and is a Needs you
   row.
2. **Sign-up approval** (You OK each one · Invites let people in · Anyone gets in), **Game previews** (Off · Site admins · Everyone,
   with this month's budget).
3. **Change history:** everything admin changed, site-wide, newest first, Undo where the change can be undone.
4. **Site switches:** a read-only list of every switch and its value, with the script that changes it ("Games play by their
   season's rulebook · on · scripts/rulebooks-flag.js").
5. **Tools:** Preview the app (as a player or a Commissioner) · Engine lab.

### A season

1. Its name, show and state ("On air · Episode 10 of 13 aired · finale Dec 16").
2. **What's left**, while it's being set up: Rulebook ✓ · Cast ✓ · Schedule · Games · Research, each a door; the first undone one
   is the page's one action ("Set the schedule"). Once everything's done the list becomes one line ("Ready · first episode Sep 24")
   and goes once the season airs.
3. **Needs you on it** (the split on Episode 10 → Decide).
4. **Episodes:** the next one and the last three, each with where it stands (settled · final · split · hasn't aired); All 13. A
   30-episode season shows the same four rows; All opens the list by week.
5. **Its games** (N21): each with its couch, kind, players and who runs it ("Nobody runs it" flagged). A row opens the game's admin
   page.
6. **Setup:** Schedule · Cast · Rulebook · Research · Bingo · Suggested games, each with its line.
7. **Delete ZT Survivor 51** (the season's only Delete).

### An episode (a split decided in place)

1. Its name and state: "Episode 10 · aired Wed 8 PM · early results · final at noon".
2. **Names hidden** while the owner hasn't marked it watched: one line, "Names are hidden until you've watched Episode 10", and
   **Show names**, remembered for this episode in admin.
3. **The split** (when there is one), first: what's in question ("How someone left"; with names: "How did Ori leave?"), why it's
   here ("The bot looked again at 12:15 AM and couldn't tell"), **both answers side by side**, each with who said it and when, then
   what it reaches ("Out of 3 games until decided · 9 players"). The choices: **Voted out** · **Quit** (equal weight: neither is
   preselected or louder), **Something else…** (Correct it), and **Leave it to the bot** (it asks again at 11 AM, before final).
   After a choice: "Decided: Voted out · in 3 games · Undo".
4. **Its results in the games**, grouped by what happened (counts while names are hidden).
5. **Answers:** each source; **Research now**; Paste an answer (the fallback while the bot is down).
6. **Trivia · Bingo.**
7. **Clear Episode 10's results** (hold), last.

The Fact page goes: the episode decides, in the episode's words (decision 7).

### A game

1. Its name, kind, season and couch; its state ("Playing · Ep 10 of 13", "Archived Nov 21 by you · Bring back").
2. **Needs you on it:** "Nobody runs it · Make someone the Commissioner".
3. **Its settings, read-only**, in How it plays' words, from the game's own rows (so a new kind of game shows here without a new
   layout, N31): "Draft 3, start 2 · head to head · locks at airtime · own pace: Relaxed · waivers: Standard". Under them **Change
   its settings**, which opens Manage this game under the admin bar (§3).
4. **People:** Commissioner, Helpers, players; each opens their seat.
5. **Join code** (with Copy), and **Open it as its couch sees it** (read-only).
6. **Archive** (its own row: "Hides it from its couch's lists; its history stays · Bring back any time"), or **Bring back** while
   archived.
7. **Delete Lineup League** (hold), last.

### A person

1. Name, username, joined, last active.
2. The panel for their state, with its action: waiting (**Approve**), can't sign in (**Let them back in**).
3. **Their couches and games** (seats), and reports they sent.
4. **Account:** Name and email · Password (a temporary one, shown once) · Signing in (Stop them).
5. **Sign in as jordan** ("for an hour; their own settings can't be changed while you're them", decision 15).
6. **Delete jordan's account** (hold).

### A couch

1. Name, owner, people, games.
2. **Needs you on it:** "Nobody runs ZT Extra's game · Make someone the Commissioner".
3. **People** (the owner marked) and **Games**.
4. **Owner:** "alex started it" and **Make someone else the owner** (decision 17, T6), which works when the owner's account is
   gone too.
5. **Who fills in results** (the couch's own switch).
6. **Delete ZT Extra** (hold; restorable for 30 days).

### A report

The message; who sent it (opens them), when, from which page and game; **Mark done**; **Sign in as jordan**; **Delete this report**
(hold). Reply to the sender is later (decision 12).

### A rulebook

Its season and state; what needs you on it (a fix to review); its parts, each with Edit; research checks; history; lock; starting
point; **Delete it from the library** (hold, at the foot: D138).

### A show; a cast member; a season's Schedule, Cast, Research, Bingo

As today, repainted, with the renames (§9). A show: its seasons, What the show calls things, research sites, **Show art and
photos** (one switch, D86), Archive, Delete. A cast member: Name, Photo, Group, properties and Bio, each with **Change** (was
Override), Lock, Remove.

### Bars admin lays over the app

All three carry admin's mark, sit on top of the app, and leave in one tap.
- **Preview the app:** "Previewing as a player · your own account · 58 min · Back to Admin" (or as a Commissioner). An hour,
  like Sign in as (decision 14); admin's doors hide underneath, because the bar is the way back.
- **Sign in as jordan:** "Signed in as jordan · 52 min · Back to you".
- **The admin bar in Manage this game:** "Admin · changing Lineup League for ZT Survivor 51 · alex runs it · Done".

### The admin notification

- **A push** when something new needs you, at most one an hour, none between midnight and 8 AM; the bot down pushes at once on an
  episode night (decision 3). Its words never name a cast member or an outcome: "1 result needs you · ZT Survivor 51, Episode 10";
  several: "3 things need you · a result, 2 sign-ups". It opens Admin home; one thing opens that thing, with Back to Admin home.
- **A dot on your picture** in the hub while anything needs you; the profile sheet's row reads "Admin · 4 need you".
- **Your settings › Notifications** has an Admin kind for site admins (on; the quiet hours; the bot down at once on episode
  nights).
- Admin isn't in the bell: Admin home is admin's one list.

## 6. The flows

Taps count from a push, or from Home (the hub) where it says so.

| Job | Path | Taps |
| --- | --- | --- |
| T1 Anything need me? | a push opens Admin home · or the hub's dot: picture → Admin | 1 · 2 |
| T2 Decide a split | push → Admin home → **Decide** → (Show names) → **Voted out** | 3–4, then 1 per extra result on the episode |
| T3 Approve a wave | Admin home → the sign-ups row → **Approve all 2** | 2 from Admin home |
| T4 Read a report | Admin home → the report row → **Mark done** | 2 |
| T5 Reset a password | Search "jordan" → jordan → Password → **Make a temporary password** → Copy | 4 and the typing |
| T6 A couch's new owner | Admin home → the couch row (or Search) → **Make someone else the owner** → casey → **Make casey the owner** | 4 |
| T7 A game by its code; archive; bring back | Search "LINEUP" → the game (settings shown) → **Archive** · later **Bring back** | 3 |
| T8 Add a show and get it ready | Shows and seasons → **Add a show** → its name → its listing → its rulebook (the bot, about 3 minutes, inside admin) → the season, What's left: Schedule ✓ from the listing, **Cast**, **Games** (Suggested games), **Research** on | about 10, all in admin |
| T9a Is the bot working? | Admin home's proof line | 0 |
| T9b Research now | the episode → **Research now** → what → **Ask now** | 3 from the episode |
| T9c Settle again | Research bot → Actions → **Settle again** → ZT Survivor 51 → what it would move → **hold** | 5 |
| T9d Release the catch-up hold | Admin home → the held row → **Release** → hold | 3 |
| T10 A site setting | Site settings → Sign-up approval → a choice (Undo in the toast) | 3, or Search |
| T14 Preview the app as a player | Site settings → Tools → Preview the app → **As a player** · out: the bar's **Back to Admin** | 4 in, 1 out |
| T15 What changed recently | Site settings → Change history | 2 |
| T16 Back to the app | **Close**, from any admin page | 1 |

**Deciding a split, in full (S2).** The push says "1 result needs you · ZT Survivor 51, Episode 10" and opens Admin home, whose
first row is that split, worded without names. **Decide** opens the episode scrolled to the split. If the owner hasn't watched,
the split reads "How someone left · 2 answers" with Show names; once shown, the two answers sit side by side. A choice applies
at once with Undo in the toast; the row leaves Needs you. Back returns to Admin home. Leave it to the bot keeps the row, retitled
"the bot asks again at 11 AM".

**Settling again (S6).** Settle again opens a sheet: **Every season** or one season (ZT Survivor 51 chosen when it was opened from
that season). It works out what would move first ("Checking… about 20 seconds"), then says it: "2 results would change in 3 games;
9 players' totals move by up to 4 points; players are told". With names hidden: "Episode 4 · 1 result; Episode 7 · 1 result".
**Hold to settle ZT Survivor 51 again** fills as it's held, and says "Can't be undone". Nothing would move: "Nothing would change;
the bot will still look again at 2 open questions" with the same hold.

**The catch-up (S3, N4).** Held: "4 seasons wait for the rehearsal's answers · Release the hold (the bot asks instead) · Load the
answers: scripts/catch-up-load.js load". Stopped: "ZT Traitors 5 stopped at Episode 3 · Try again". Start: a season and its first
episode, then a hold that says how many episodes it will ask about.

**A game that needs the site (S7).** Nobody runs it: Make someone the Commissioner (the most active person preselected, as today),
confirmed with Undo. Archive: one tap with Undo; its row turns into "Archived · Bring back". Change its settings: the admin bar
over Manage this game, Done back to the game's admin page.

**Previewing (T14).** A sheet: "Preview the app as · A player · A Commissioner · for an hour, on your own account". Choosing reloads
into the app at Home under the bar. **Back to Admin** ends it and returns to Tools. After an hour it ends by itself, as Sign in as
does.

## 7. Getting around

- **The header,** on every admin page, under the stripes: on Admin home, the mark and ADMIN with **Close**; on a deeper page, Back
  on the left named for where it goes ("‹ ZT Survivor 51", its whole label), then the clapperboard and **Close** on the right.
  Close goes back to the app page admin was opened from (the hub when it was a push).
- **Back goes where you came from.** A page opened from outside admin (a push, the show menu, a link, the end of Add a show) has
  Back to its parent, then to Admin home, and never alternates between two pages (BACKLOG 250;
  `scripts/dev-test/check-admin-back.js` is the test). The phone's back does the same.
- **The mark goes home:** the clapperboard in a deeper page's header opens Admin home from any depth.
- **Every page has its own address** (/admin, /admin/season/…), so a reload stays put and a push can open any page.

## 8. Saving, confirming and deleting

Ten ways to save become four (audit Step 5):
1. **A choice applies at once,** with Undo in the toast (a site setting, a switch, Approve, Archive, a split's answer).
2. **A field edits in a sheet with Save** (a name, a photo, a schedule).
3. **A change that reaches games shows its reach, then confirms** (Send the cast to 3 games, Change its settings, a rulebook fix).
4. **A big fix or a delete holds**, naming what it reaches and whether it can be undone (Settle again, Release the catch-up hold,
   Make every game match, Clear an episode, Delete).

The three Undos the server keeps get their toasts (a couch's Who fills in, a result's decision, a rulebook's changes). Delete is
once per thing, on its own page, last, named ("Delete ZT Survivor 51"); sub-pages don't repeat it (decision 6).

## 9. Spoilers in admin

- What the owner hasn't watched stays hidden **everywhere in admin**: Needs you rows, This week, the episode, Settle again's preview,
  a cast member's results, and the pushes.
- "Watched" is the owner's own mark as a player. An episode they haven't marked shows no names, outcomes or places, with one tap,
  **Show names**, remembered for that episode in admin.
- Hidden words name the kind and never the person: "1 result split · how someone left".

## 10. Words

One name per thing (audit Step 3; the D audit §3):

| Today | In admin |
| --- | --- |
| the desk, Admin, Site admin, Inbox, Needs you | **Admin**; its home's heading is the answer ("4 things need you") |
| Find | **Search** |
| Settings (the tab) | **Site settings** |
| Our bot, Autopilot, Runs on its own, Run now, Ask our bot, Ask it now, Our usual | **Research bot**, **Automatic research**, **Research now**, **Default schedule** |
| Act as, View as, Viewing as | **Sign in as jordan**, **Preview as a player** |
| Who gets in, Let in | **Sign-up approval**, **Approve** |
| Game admin; "sees nothing backstage" | **Helper**; "Plays" |
| Hand it on / Hand them on | **Make someone the Commissioner** (a game), **Make someone else the owner** (a couch) |
| Override, Save override | **Change**, **Save** |
| Running it | **Setup** (never "Manage", the maker's word) |
| Made-for games | **Suggested games** |
| Take it over · Its words · Holdings check | **Make it official** · **What the show calls things** · **Who holds what doesn't add up** |
| fact, canonical, league, house ruling | **result**, **decided by you**, **game**, **kept their own result** |
| castaway (on every show's screens) | the show's own word, or **cast member** |
| "ChatGPT" written in | the AI the bot really asked |
| "confirmed by 2+ sources", "the couches are handling it", "waiting on results" | the rule as it is: the bot settles, a second look, final at noon |
| Still split (on a waiting result) | **Waiting** |

## 11. The drill tree, with verdicts

| Level | Verdict | Why |
| --- | --- | --- |
| Admin home | **New screen** (from the Inbox) | the answer first, with proof; six sections; search that finds settings |
| What needs you | **Restructure** | by urgency, five before a fold, every row opens its decision (D24–D26 led nowhere) |
| This week | **New display** | where each episode stands, not four counts in old words (D29) |
| Search | **Restructure** | finds admin's own settings and actions too; Recently opened inside it |
| Research bot | **New screen** | the bot's five homes become one (D43, D44, D104; M1, M2, M3, M5, M6) |
| Shows and seasons | **New screen** | seasons first (N19); Add a show here (D148); the library inside |
| A season | **Restructure** | What's left (N20), its games (N21), Setup in one list, one Delete |
| An episode | **Restructure** | the split decided in place, answers side by side; the Fact page merged (D111, D121–D127) |
| A result's sheet | **Keep**, renamed | Correct it, Take it out, Unlock |
| People and sign-ups | **Keep**, repaint | Waiting first, Approve all (N35) |
| A person | **Keep**, repaint | Sign in as, its rule (N36) |
| Couches and games | **Merge** two lists into one page | one place to look a game or couch up |
| A couch | **Restructure** | Make someone else the owner (T6) |
| A game | **Restructure** | settings read-only, Change its settings under the admin bar, Archive / Bring back (M4, M7) |
| Reports, a report | **Keep**, repaint | |
| Rulebook library, a rulebook | **Keep**, repaint | Delete at the foot (D138); the dead switch goes (D140); in-use rulebooks live on their seasons |
| A show, sites, art | **Keep** | one art switch (D86) |
| Cast, a cast member, Bingo, Schedule | **Keep**, repaint | Change for Override |
| Site settings | **Restructure** | Health, three settings, Change history, Site switches, Tools |
| Change history | **New display** | site-wide (T15) |
| Site switches | **New screen** | read-only, with each script (O65–O75) |
| The three bars | **New** | Preview as a player gets a bar and an hour (O8); the admin bar is new |
| The admin notification | **New** | push, dot, profile row (O18, O1) |

## 12. Left out, and why

- **The wide layout** (a list beside its page): after the phone design (decision 18). Every page is a single column that a wide
  layout can split later.
- **Reply to a report's sender:** later (decision 12).
- **A numbers page** (sign-ups and couches over time, accounts on classic): nothing on screen asks for it yet (N41).
- **Backups, restores, migrations, the flags, the Neon password, the hosts' dashboards:** they need keys the site mustn't hold;
  Site switches names the scripts.
- **Sports at scale** (a 2,500-person roster, finals by hand): its round, before January (N55–N57). Lists already search and filter,
  so a long roster fits the same page.
- **Roles for other admins:** one owner. Nothing is worded as if there can never be a second.

## 13. What the designs need from the server

What the mock-ups show that the app can't do yet:
- the bot's status per machine on a read admin can poll cheaply (`ask-bot.ts` health exists; nothing keeps the last answer);
- an Admin push kind, at most one an hour, with quiet hours (new; no notification has quiet hours today);
- Settle again for one season, and a dry run of what it would move (today it settles every season, with no preview);
- releasing the catch-up hold from a route (today a script); start and try again already have routes;
- changing a couch's owner as admin (today only the owner can hand it on);
- bringing back an archived game (no route);
- a site-wide change history (each page keeps its own);
- the hourly job's last run (it needs a heartbeat written);
- Preview as a player lasting an hour (today a 30-day cookie);
- names hidden in admin by the owner's own watching marks (today only the episode page, forgotten on leaving).

## 14. Choices for the user

The audit's 18 decisions, with this round's recommendation where it adds to the audit's, are in the story. Two are new here:
- **Six sections or seven:** Rulebooks inside Shows and seasons (six, the owner's own groups), or Rulebooks as a seventh row on
  Admin home (§6 as written)?
- **Changing a game's settings from admin:** open the game's own Manage this game under the admin bar (one editor; the maker's tool
  visibly borrowed), or an editor of admin's own (never inside the maker's tool, but a second copy of every game setting to keep in
  step)?
