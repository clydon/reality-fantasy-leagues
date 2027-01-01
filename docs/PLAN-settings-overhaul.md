# Settings: the overhaul

> **Status (December 31, 2026):** One door is live since 4.3 (December 23), and a game's settings as one page since 5.23. Left: Round 5, the site admin's desk.
>
> *Before that:* **One door (2026-12-23): built on branch `settings-one-door`, not released. Read this part first.** The user, for the third time:
> "confusing that there are two; the gear and the profile pic ... look at any 'settings' menu ... wordy does not solve the issue."
> The round, its reasons, every menu's verdict and the walks: [design-round/settings-one-door.md](design-round/settings-one-door.md).
>
> **Superseded by it:**
> - "one gear on every bar" (Round 0): there's no gear. Your picture opens your page; a show, a league, a game and a couch each have one ⋯.
> - Your settings as one page of live controls (the redesign's piece 5): rows with their values, one page down and never two.
> - your picture's own sheet (the redesign's step 8): its numbers lead your page and open Your record.
> - "three results choices" on a show (Round 2): two. "Your default" is picking what your page says.
> - light mode, and choosing it (P4a's appearance setting): retired; Night for everyone (0d5e343fa).
>
> **Still holds:** plain names, a change saves at once with Undo, asking before what Undo can't take back, sharing on by default, Manage
> this game and its page.
>
> **In code:** `src/new/settings/` (you.tsx and its you-*.tsx pages, show-options.tsx, rows.tsx), `src/new/ui/options.tsx` (every ⋯),
> `YouDoor` in ui/bars.tsx. Old links still arrive: `/settings?page=phones` opens Account, a show's `/settings` opens its ⋯.

> **Round 5 (2026-11-22): admin's full audit, phone first; waiting on the user's 18 decisions.** The user: admin is used on a
> phone more often than not, and "the desk" is just admin settings. design-round/admin-audit.md (with its four papers:
> desk-r0-audit, admin-audit-outside, -needs, -tasks) replaces Round 0's wide-screen shapes (desk-r0-spec, -first-view and
> their story, marked replaced). The page: https://claude.ai/artifact/6ijx8Nziw3NVn6fzCbhMoA.
>
> **Status (2026-11-21): Round 4 live** (pushed 03730f59; no migration; the user took the recommendation on its story: Recent
> changes keeps its name). Next is Round 5, the site admin's desk, when the user wants it. Detail: Round 4, below, and
> design-round/settings-r4-spec.md. Round 3 is
> live: 3a pushed 535e2ecf; 3b pushed af417333 (the user took all four recommendations on its story,
> https://claude.ai/artifact/SCCquWVBtn7qhotipLmcyx; compare-totals: no league moves).
>
> **Round 2 (2026-11-21): merged and live** (pushed ce891ba2; migration 0448 on production, rehearsed first; the snapshot
> `pre-settings-r2-2026-11-21` keeps 7 days). The user took all three recommendations (leaving drawn quiet, three results choices,
> no band without art; design-round/decisions.md). PFD 82 and Impeccable 33/40 after one batch of fixes (the bar: 80 and 32).
> Story: https://claude.ai/artifact/YMCNuwKciTJuGD91Q9XYrd. Next is Round 3 (running a game): the sports lane's branch
> `sports-playoffs` merged 2026-11-21 (1484417a), so it can start.
>
> **Round 1 (2026-11-20): merged and live** (pushed c440bf5f, 2026-11-20 at midnight; migration 0447 on production, rehearsed first;
> the snapshot `pre-settings-2026-11-20` keeps 7 days). PFD 82 and Impeccable 33/40 after one batch of fixes; the user took all four
> picks.
>
> **Round 0 (2026-11-20): done and decided.**
> - **The cuts and adds:** approved. The user took every recommendation, added A5, and settled C8 (Grok goes too).
> - **Round 0's choices**, on its story https://claude.ai/artifact/UkbTP7G4f7uQhVqp32UMNm:
>   - Shape 1, with Your settings' first view as groups;
>   - one gear on every bar;
>   - all four names.
> - **Round 1's bar:** PFD 80 or more and Impeccable 32 or more out of 40.
>
> "What you decided", below, and design-round/decisions.md have them. Nothing in the app is built yet. Every setting, where it lives and a verdict on each are in the audit:
> [design-round/settings-audit.md](design-round/settings-audit.md). The proposals page the user answered on:
> https://claude.ai/artifact/3VjAovJaVsBkfZcLEqoY4V. The lane: `rfl-settings` (port 3018, database rfl_settings, branch
> settings-plan).

## What you asked (2026-11-20)

- "a full settings overhaul": your settings, Backstage and the admin's. "We need them to be much much much more intuitive than it
  is today... dont feel locked into the design we have today if we can figure out something better."
- "a full audit of the settings menus", and "identify if theres any 'missing' settings, or settings that really arent needed... we
  want all options on the table... whether that means reducing or just organizing... we must make this feel a whole lot better."
- "rename backstage. i think its too cheeky of a name. we can be more literal. same for any other settings name."
- The backend changes only where a design calls for it. The admin's comes last ("its just me"), with an eventual pass.
- The philosophy: UIUX Studio's "Eight steps to improve app settings UX", minus its user testing.

## The guideline this follows

It's the same guideline the whole app's game screens went through (the design round, 2026-11-14 to 11-17):
- **[DESIGN-PROCESS.md](DESIGN-PROCESS.md):**
  - Intent, then Perception-First Design, then Impeccable, once each per page; then one check and one batch of fixes.
  - The structural lens: every surface, and every level you can drill to, gets a verdict (keep, repaint, restructure, new display,
    new screen).
  - A disagreement goes to you as a named choice.
  - A screenshot story at 390, then a pause.
- **[DESIGN-ROUND-PACKET.md](DESIGN-ROUND-PACKET.md), "The round's frame":**
  - the five lenses and three flavors;
  - the lay-of-the-land and busy tests;
  - soul, not sterile;
  - borrowing patterns from apps that already solve our problems.

  Its order put this work last, as step 12 ("the wizard, game settings, onboarding, couches, account settings"). The wizard and
  game settings have since been redone (Start a game, 2026-11-19), and step 4 handed this track "Where you are's eight controls"
  (decisions.md, 2026-11-15).
- **[APP-REVIEW-DESIGN-BRIEF.md](APP-REVIEW-DESIGN-BRIEF.md):**
  - Overview first, depth on demand.
  - Serve the watcher, the occasional player, the solo player, the group, the serious player, and "commissioners and operators...
    without the management workflow overwhelming ordinary watching and playing".
  - No casual/expert switch.
- **The settings philosophy you picked** ([uiux.studio/blog/app-settings-ux](https://uiux.studio/blog/app-settings-ux), minus step 8,
  testing with users):
  1. Audit every setting.
  2. Group by what people want to do, not how the product is built.
  3. Label the outcome in plain words.
  4. Choose smart defaults, so fewer people need settings at all.
  5. Use the right control for each setting.
  6. Add search when the list is long.
  7. Confirm changes clearly, with Undo.

### The settings rules

The rules for this plan, merged from the sources above and your earlier decisions. Each round's Intent spec applies them, and any
of them can be argued with:

1. **A setting lives on the thing it's about:** you, a show, a couch or a game, with one door to each that works the same
   everywhere. Inside a home, group settings by what people want to do (the article's step 2). *(Round 4, 2026-11-19: "people think
   of a game, not of Backstage". You approved it.)*
2. **Each setting earns its place, or it goes.** A control stays only if people really disagree about the right value, the wrong one
   would cost them something they'd notice, and they'd think to look for it. Otherwise the app picks well and says so. *(Your ask;
   the article's steps 1 and 4.)*
3. **Plain, literal names, saying the outcome; a short line under anything that could be misread; no double negatives.** *(The site
   mock's settings principles, 2026-10-22; "rename backstage", 2026-11-20; the article's step 3.)*
4. **Value first.** A row says its current value; a tap opens its control in place; a fixed setting says why it's fixed. *(Settings
   D, 2026-10-31; Round 4.)*
5. **Recommended, marked the same way everywhere;** a changed setting keeps a dot and offers Reset to recommended. *(The site mock;
   the desk's regroup, 2026-10-28.)*
6. **One way to save, set by how far a change reaches:**
   - Just you: it applies at once, with a real Undo.
   - Others, but reversible: at once, with Undo and a line in the change history.
   - It moves standings: a preview, then confirm, then Undo until the next episode.
   - Hard to undo: a sentence saying what happens, hold to confirm, restorable for 30 days.

   *(Guards by blast radius, 2026-10-22; the article's step 7.)*
7. **Deleting comes last, in red, named for its thing;** never among everyday settings. *(The desk, 2026-10-28; the article's
   anti-patterns.)*
8. **Settings use ordinary controls.** A switch for on or off, a list for one of several, a confirmed button for anything
   destructive (the article's step 5; Impeccable's Operate mode). The Lower Third look comes in through type, colour and density,
   never as costume. A runner's options never spill onto a player's screen.
9. **Every lens and flavor:** own pace and live, spoilers (what a setting's words reveal, and when), sports' words and scale, story
   shows, someone solo, someone who only watches, someone on two couches.
10. **Phone first at 390:** 44 px targets and 3:1 edges (BACKLOG 34, 105).

Two of the article's defaults would overturn decisions you've already made, so yours hold:
- **Sharing.** Seeing what your couch watches is the app's purpose, so sharing stays on by default (2026-10-22).
- **Theme.** Everyone is on Night (2026-11-01), rather than following the phone.

## What's wrong today

1. **Settings are filed by when they were built, not by what they're about.**
   - One show's settings for you sit in three homes: the show's menu, Where you are, and Settings' folds.
   - A game runner's sit in six: Backstage's pages, the game's ⋯, the draft room, the waivers sheet, the couch's sheet, and two rows
     of your own Settings.
   - There are about 25 places in all, with about 150 controls that act like settings.
2. **The same choice appears in several places, under different names.**
   - Turning this phone's notifications on: six places, four wordings.
   - "Don't hide results from me": three controls in three vocabularies. The main one, Hide scores, does nothing on a show you only
     watch ✓.
   - "Settings" names four different screens, and "Admin" is both the site's area and a game role.
3. **Many controls no longer do much.** Results now settle on their own. That leaves Backstage's Results page, its results jobs,
   "Who can fill in results", "Your AI for results", the Backstage notification switch ✓ and the desk's "Who decides results" with
   little or nothing to do. Others are presets over switches (sharing's three levels), or one choice split in two (early and final
   results).
4. **Things people expect are missing.**
   - For you: an email to reset a password, deleting your account, seeing or turning off your other phones.
   - For a show or a couch: settings per couch (chat, privacy), muting a show for a while, leaving one game rather than every game
     on a show.
   - For whoever runs a game: renaming it, removing one person from it, changing its safe options after the start.
5. **Saving behaves differently from control to control.** Some Undos are real, some only re-send the old value, and some are
   missing. There are four ways to confirm. "Recommended" is a badge, a word or "Suggested", and its hard-coded values mark some
   unchanged games as Changed ✓.
6. **The names are playful or insider:** Backstage, Quiet nights, Shows that move along by themselves, What your couch sees, Keep me
   live, Make it ours, Lock it down, waivers' "feel" and Fine-tune, Our bot, Act as them.
7. **Things are deep.**
   - Settings opens only from the hub's picture, and every fold is 4 taps away.
   - Links into Settings land with the folds shut.
   - Waivers' Fine-tune is about 6 taps.
   - A game's settings open only from the game's ⋯: not from its card, Tonight, or a change in the history.
8. **Bugs turned up along the way.**
   - Signing out leaves the phone getting your notifications ✓.
   - A Game admin can undo a Commissioner's setting changes ✓.
   - The results-to-fill-in push still tells runners to copy and paste ✓.
   - A pointer leads to a heading that doesn't exist ✓.

   They go to the backlog now (below), apart from the redesign.

✓ = checked by hand in the code, not only by an auditor.

## The direction: cut, re-home, rename

**1. Cut.** Every setting gets a verdict (the cut list below). The aim is fewer settings, not just tidier ones. If every
recommendation holds:
- your Settings drops from about 30 controls to about 15, before any of the additions below;
- a show's settings for you, from about 20 to about 10;
- running a game loses its results controls and its duplicate homes.

**2. Re-home.** Four homes, each with one door, opened the same way everywhere:

| Home | Its door | What lives there |
| --- | --- | --- |
| **You** | your picture | your account; when results reach you; notifications on this phone, and which ones; privacy; appearance; help. Grouped by what you want to do, the most-used first |
| **This show** | the show's ⋯ | the episodes you've watched; what happens when a new one airs; this show's notifications (including mute it, for a while or for good); hiding it from your couch; removing it; leaving its games |
| **This couch** | the couch's name, wherever it shows | who's on it; invite; this couch's chat notifications; what it sees about you; leave. For its owner: rename, a new code, hand it on |
| **This game** | its ⋯, its card, Tonight's line, a change in the history | for a player: How it plays, your sheet, leave this game. For whoever runs it, everything about it: Round 4's page grown to take in who's playing and their roles, waivers, points, computer players, the draft's settings, the change history, and stopping the game |
| **The site** | its own pass, last | |

**Decided in Round 0 (2026-11-20): one gear on every bar** (the hub, a show, a couch, a game) opens that thing's own page above,
replacing the doors in this table. The ⋯ keeps only things to do.

**You** also gets a short **"Changed elsewhere"** list: every show, couch or game where you've changed something, each a link.
"Where did I turn that off?" then has one answer.

**3. Rename, and settle how things behave.**
- Literal names: the audit's list of proposals, put through Impeccable's clarify.
- One way to save, by how far a change reaches.
- Recommended and Reset everywhere.
- Every link into settings opens the exact setting, already unfolded.
- Search, if a list is still long after the cuts (the article's step 6). It's probably needed only for whoever runs games and the
  desk.

### What happens to Backstage (a named choice for you, in Round 0)

- **A. Retire it (my recommendation).**
  - Everything about one game moves to **Manage this game**, on the game itself.
  - The few things that cover a couch's whole season (its own copy of the rulebook; freezing rules and joining) become one short
    section, reached from any game you run there.
  - A runner's jobs (start the draft, answer a join request) come to the strip like any other move.
  - Each game keeps its change history, and the couch-wide one stays on the show's ⋯.

  Why: results settle themselves now, its remaining jobs are per game, and it sits three taps under a ⋯ behind a name Joanna won't
  guess.
- **B. Keep a thin hub, renamed** (say, "Games you run"): a list of the games you run on a show, with their jobs, each row opening
  the game's own page. It suits the Tinkerer, who runs three games at once.
- **Either way the word goes.** "Manage this game" and "Games you run" are the leading candidates. The roles need clearer names too:
  Commissioner and Game admin are hard to tell apart, and "Admin" collides with the site's. Round 3 settles those words.

### The shapes Round 0 shows you

Grey boxes at 390, on the same situations, so they compare fairly:
1. **Homes by subject (my lean):** the four homes above, each opened from its subject.
2. **One Settings, scoped:** a single Settings screen for everything. It opens on the part for wherever you came from, with You ·
   This show · This couch · This game as tabs.
3. **Ask, don't file:** Settings leads with the questions people come with ("Fewer notifications", "Avoid spoilers", "I'm behind on
   a show", "Change my name", "Leave a game or couch", "Run my game"). Each opens just the controls that answer it, wherever they
   live.

The shapes can combine: for example, 1, with 3's questions at the top of You.

## The proposed cuts

Numbered so you can approve them by number ("yes to all" is fine). Each round's Intent spec confirms its own. The audit has every
setting's reasoning.

**Approved 2026-11-20**, all as proposed. The user's answer: "Settings proposals: yes to your recommendations, except yes to A5.
Let's talk about C8." C8 was then settled: drop the setting and Grok too, leaving one ChatGPT link (its row). C1 and C29 still get
pictures in Round 0 before they're built.

**You**

| # | Today | Proposal |
| --- | --- | --- |
| C1 | Hide scores until I reveal · Shows that move along by themselves · Keep me live | **One choice**, "When results show": an account default (wait until I've watched / straight away), with exceptions per show. Sports scores too becomes its sports line. *Backend: the guard reads one setting; today Hide scores only works on shows you play* |
| C2 | Early results · Final results notifications | **Merge** into one "Results" switch |
| C3 | Invites and join requests notifications | **Default** on, with no switch: someone's waiting on you |
| C4 | The Backstage notifications switch | **Drop**, and stop its push (BACKLOG 235) |
| C5 | Lineup reminders | **Keep**, named for everything it covers (your draft turn and waivers too) |
| C6 | What your couch sees: three levels and four switches | **Drop** the levels. **Keep** "how far I've watched", with the live preview. **Merge** "when I'm watching" into it. **Default** GIFs and reactions on (posting one is the choice) |
| C7 | Settings' Your couches fold | **Drop** from Settings: the couch gets its own home, and the hub keeps its switcher |
| C8 | Your AI for results | **Drop** the setting, and **drop Grok** (the user, 2026-11-20: "We've pretty consistently been using ChatGPT, so i think we should drop grok and just have the chatgpt link"). The Ask an AI sheet has one link, Open in ChatGPT, with "Copy the question" kept as the quiet fallback for any other AI. Its reach: the Settings fold (settings.tsx); the sheet's APPS and choice logic (ask-ai.tsx, data.ts `useAiChoice`); `chatLink`'s Grok branch (src/lib/ai-brief.ts); the profile route's `ai` (profile.ts `AI_CHOICES`); check-new-settings.js's AI cases. `user_settings.ai` is then unread: drop it with BACKLOG 199's tidy. Built in Round 1 |
| C9 | How each game works | **Move** to each game's How it plays |
| C10 | Back to the classic design | **Drop** with step C, after Dec 16 (BACKLOG 45) |
| C11 | The full design (a link to the old mock) | **Drop** |
| C12 | Appearance in Quick settings | **Keep**, as one row with its value |
| C13 | Take the tour in two places | **Keep** one |

**This show**

| # | Today | Proposal |
| --- | --- | --- |
| C14 | Where you are: a row per episode, I'm up to date, Keep me live, Save | **Keep** one list of episodes with "I've watched them all" at its top, and Save with Undo. I'm up to date stops switching anything else on |
| C15 | Keep me live, and Settings' Move along | **Merge** (C1's per-show part): "When a new episode airs: ask me · mark it watched · nothing" |
| C16 | This show's six notification switches | **Merge** with Settings' list into one list (each moment off for this show), and **add** Mute this show, for a while or for good |
| C17 | Watch privately, a sheet inside a sheet | **Keep**, one level up. Offer it in Add a show; hide it when you're on no couch |
| C18 | Leave these games (every game on the show) | **Move** to "Leave this game" on each game, keeping "Leave all my games here" on the show |
| C19 | Where you are on a game's ⋯ | **Drop**: it's the show's |
| C20 | Where you are on a sport whose scores show live | **Drop**: it does nothing there. Say "Scores show live" |
| C21 | Add a show's "Look up all N that are out" | **Default** on |
| C22 | "You both watch"'s Not now, which lasts for good | **Default**, renamed, with Undo |
| C23 | Following a team, and Add to my shows (sports) | **Merge**: one way to follow |
| C24 | Watch it as if live, only on the hub's card, for 36 hours | **Keep**, on every finished game, with a list to end any |

**This couch**

| # | Today | Proposal |
| --- | --- | --- |
| C25 | Which couch the hub shows, kept per phone | **Keep**, in the hub's header, saved for your account |
| C26 | Couch chat notifications, one choice for every couch | **Move** to each couch, with an account default (new storage) |
| C27 | Who can fill in results | **Drop** (default: anyone). The desk keeps its override |
| C28 | Hand it on, with no confirm | **Keep**, with a confirm |

**Running a game**

| # | Today | Proposal |
| --- | --- | --- |
| C29 | Backstage | **Retire it or thin it** (the named choice above), and rename |
| C30 | The Results page, its results jobs, and How results get in (Copy and paste, One tap, Autopilot) | **Drop** where the bot runs the season. **Keep** "enter who went home yourself" and house rulings as the runner's override, on the episode's page. One tap and Autopilot return with the paywall (BACKLOG 113) |
| C31 | Remind them | **Merge** into the runner's jobs, or **Default** (the hourly reminders already go) |
| C32 | Waivers' settings sheet, and the game's "Replacing people who leave" | **Merge** into one control on the game. **Keep** the preset, when waivers start, the rule, the windows and the swaps. **Default** the fallback pick on. Make the timing rows real controls (the server takes them), or **Drop** them |
| C33 | What players see (waivers) | **Merge** into How it plays |
| C34 | Change the points; Make it ours and the rest of the rulebook copy | **Move** the points to the game. **Move** the rulebook copy to the couch-and-season section, for the Tinkerer only |
| C35 | Members & roles | **Per game**: who's playing, their role, and remove from this game. **Drop** the Invite and Leave duplicates |
| C36 | Computer players | **Move** to the game |
| C37 | Competitive mode / Lock it down | **Move** to the couch-and-season section, renamed (say, "Freeze rules and joining"), off by default |
| C38 | Archive and delete, in three places | **One** Stop on the game. The Finished fold keeps "Archive all" |
| C39 | Together or own pace | **Keep** as is: shown, and fixed |
| C40 | Team size | **Keep**, as a real control before the draft (the server takes it) |
| C41 | Recent changes | **Keep**, renamed. Each line opens its game's settings |
| C42 | Draft settings | **Keep** in the room, linked both ways with the game, in the wizard's words |
| C43 | BACKLOG 198 ("Tick all" for held results) | **Close**: there's nothing left to tick |

**The site admin's desk** (its own pass, last)

| # | Today | Proposal |
| --- | --- | --- |
| C44 | Who decides results | **Drop** (BACKLOG 168), after its data step |
| C45 | Sources to confirm; When answers disagree; Who fills in on new couches | **Default** (2; on; anyone), and fix the words that still describe the old rules |
| C46 | Autopilot, our usual schedule, which AI the bot asks | **One** "Research bot" page, with the per-run choices that have no screen today |
| C47 | The Gemini card; Leagues play by it; the library row in Settings | **Drop** |
| C48 | The rulebooks flag | **Move** to a script, as the game-specs flag is |
| C49 | Episode length; Its words; No art or photos; View as | **Move** to Setup's schedule; **Merge** with the rulebook's cast words; one switch, worded positively; a labelled row |

## Missing settings to consider

**Approved 2026-11-20:**
- **Each in its round:** A3, A5 (the user's addition), A6, A7 (with C1), A8 (with C17), A9, A11, A13–A17.
- **In the admin round:** A19 and A20.
- **Not now:** A4, A10, A12 and A18.
- **Waiting on BACKLOG 185** (account recovery, before strangers sign up): A1 and A2.

| # | Missing | Home |
| --- | --- | --- |
| A1 | An email to add or change, so you can reset your own password (username accounts can't today) | You |
| A2 | Delete my account: the desk's deletion, made self-serve, held, restorable for 30 days | You |
| A3 | My phones: which get notifications; turn one off; sign out everywhere (a password change leaves other phones signed in) | You |
| A4 | Send a test notification (the route exists) | You |
| A5 | Install the app: help for each kind of phone | You |
| A6 | Mute this show, for a while or for good | This show |
| A7 | Hide results for one show only (C1's exception) | This show |
| A8 | Add a show privately | This show |
| A9 | This couch's chat notifications (C26) | This couch |
| A10 | What this couch sees about you, with an account default | This couch |
| A11 | Leave one game (a route; the server's takeOut already works game by game) | This game |
| A12 | Notifications per game, for the One-Gamer (or through the show's list) | This game |
| A13 | Rename a game | Running a game |
| A14 | Remove one person from one game | Running a game |
| A15 | The options that are safe to change after the start: team size before the draft, waiver timing, lineups hidden until the lock, when the draft opens, ending at a phase | Running a game |
| A16 | BACKLOG 164 (replacements on by default), 165 (an empty slot fills from the bench), 166 (make a missing move for someone, merged with waivers' Pick for them) | Running a game |
| A17 | BACKLOG 230 (a new moment mid-season: count it from the start, from the next episode, or let the players vote) and 231 (the players vote on a change): the general way a running game changes | Running a game |
| A18 | Hand a seat to someone else (classic had it) | Running a game |
| A19 | A game's settings on its desk page | The desk |
| A20 | Settle again, and releasing the catch-up hold, as desk actions instead of scripts | The desk |

## The rounds

Each round is one session (sometimes two). It runs the design process once and ends with a screenshot story at 390 and a pause
for you. The order goes by reach: everyone first, then runners, then the admin. After Round 0's cuts, small rounds can merge.

**Where they run.** The sports lane holds the main folder (branch `sports-playoffs`, step 2.7). Round 0 builds nothing but needs
the app running with fixtures, so it gets a lane of its own (scripts/lane.js). Round 3 waits for 2.7 to merge, because 2.7 edits
Backstage's settings files (src/new/backstage/settings.tsx, game-settings.tsx, src/lib/server/backstage-games.ts).

### Round 0: the map, the cuts and the shape (no build)

**Done 2026-11-20.** Story: https://claude.ai/artifact/UkbTP7G4f7uQhVqp32UMNm.
- **What it made:**
  - Intent's structure: [design-round/settings-r0-spec.md](design-round/settings-r0-spec.md).
  - PFD's first views: [design-round/settings-r0-first-view.md](design-round/settings-r0-first-view.md). Its new finding: a
    "what you'll still get" line under every notification choice.
  - Impeccable's brief: [design-round/settings-r0-shape.md](design-round/settings-r0-shape.md).
  - The names: [design-round/settings-r0-names.md](design-round/settings-r0-names.md).
  - The capture: `scripts/dev-test/story-settings.js`, 31 situations.
  - 12 grey boxes (`.ui-atlas/stories/settings-r0/`, local).
- **The check:**
  - PFD scored today 48, Shape 1 69, Shape 2 59, Shape 3 70.
  - Impeccable scored Shape 1 28/40, Shape 2 25, Shape 3 27.
  - One batch of fixes followed.
- **The reviewers split** on Your settings' first view (Impeccable: groups; PFD: questions) and on the way in (the structure's doors
  against PFD's one gear on every bar). Both go to the user as named choices, with my recommendations: groups, and the gear.

The round's original steps:
- **Render today.** Every surface in the audit, at 390, in each role and situation below, as the "before" frames. Extend
  census-app.js's settings set, or write story-settings.js after story-game-settings.js.
- **The system map.** Every setting by subject, home, name and verdict (from the audit). Plus the shared parts: the settings row,
  the switch row, a choice, a fold, a sheet, the Undo toast, the guards, the dot and Reset.
- **Show the options.** The three shapes as grey boxes on the same situations, and the cut list as before and after wherever it
  changes a screen.
- **Names.** The literal-name candidates, through Impeccable's clarify (Backstage's replacement, the roles, the fold titles).
- **Skills.** Intent (organize, journey) for the map and the shapes; PFD solve on the shapes' first views; Impeccable shape for the
  grey boxes; one check.
- **You decide:** the shape, Backstage's fate, the cuts (by number), the adds, the names and the order of the rounds.

### Round 1: You, and notifications as one system

**Built 2026-11-20 (branch settings-plan); reviewed the same day: the user took all four picks and asked for the sheet's ring
fixed, both built** (decisions.md, 2026-11-20). Story: https://claude.ai/artifact/97sfST4Ut41ib5HUHJPpjH.
- **The design process:** Intent's spec [design-round/settings-r1-spec.md](design-round/settings-r1-spec.md); PFD's first views
  [-first-view.md](design-round/settings-r1-first-view.md); Impeccable's brief [-shape.md](design-round/settings-r1-shape.md); the
  check, the fixes, what's open and the choices [-check.md](design-round/settings-r1-check.md).
- **Built:**
  - Your settings (/settings): you, the plate only while nothing reaches you, then five groups each with its value
    (Notifications, When results show, Privacy, Appearance in place, Your shows couches and games), then Account and help, Site
    admin and Sign out. Each group is a page (`?page=notifications|results|privacy|yours|account|phones`).
  - The hub's gear opens it; your picture's sheet keeps a quiet Your settings row and lost Take the tour (C13).
  - Notifications: this phone; the kinds as outcomes (C2 one Results switch, C3 invites always, C4 Backstage gone and its push
    stopped, C5 renamed), read as off while nothing reaches you; Couch chat on every couch; what's set on a show or a couch, each a
    link. A show's Notifications: Mute (a day, a week, until I turn it back on; reminders still come) and its kinds. A couch's page:
    its own chat choice (My default first). A push's Notification settings button (public/sw.js v4). The bell's foot links here.
  - C1: "Straight away" now means every show (guard.ts progressFrom). C6: one Privacy switch; GIFs and reactions show when posted.
    C7–C11 as decided; C8 removes Grok and the AI setting. A3 Your phones; A5 Install the app; Allow notifications for a blocked
    browser. BACKLOG 237: signing out turns this phone's notifications off. Acting as someone can't change their phones or push.
  - Migration 0447: `notification_prefs.muted`, `couch_members.chat_notify`.
- **Checks:** `npm test` (2513, all pass after updating the three tests the round changes); the API halves of check-new-settings,
  check-new-notify and check-new-sharing pass, updated for the round. After the review their browser halves were rewritten for
  the new screens and all three pass whole (2026-11-20, port 3018): check-new-settings (Your settings' groups and values, the
  plate, When results show's ask, pages by address and Back, the profile, the gear, Ask an AI's one link, the map and a couch's
  page, Your account and phones), check-new-notify, 183 (Notifications, the plate and Not now, a show's Mute, listed exceptions,
  a couch's chat row, the bell's foot, the iPhone's Install the app, Sign out taking this phone's subscription) and
  check-new-sharing, 87 (Privacy's one switch, jordan's hidden show; Who's watching and the rail's who-line skip: stale since
  earlier rounds, BACKLOG 70). check-keep-up's Settings part is updated, but its where-sheet half was already stale (BACKLOG 70).
  Two old API lines were stale, not the code: a week's mute ends on the hour after, and alex's default colour can be the one the
  check picks (it now picks one that isn't his).
- **The merge:** a trial merge with sports-playoffs (step 2.7) conflicts only in HANDOFF.md; src/new/data.ts merges by itself.
  Migration 0447 only adds two columns (sports' is 0312). Both branches had taken BACKLOG 232: this one's became 237.
  Built in rfl-merge as `merge-settings` (origin/master 0bc326dd + this branch, a fast-forward): `npm test` 2513 pass, `next build`
  and eslint on the changed files clean. Rehearsed on Neon (rehearse-settings-2026-11-20, ep-bold-field, from production,
  2026-11-20): 0447 applied, `[check] all good`, rulebooks backfilled, game specs PASS (10 of 10), and the rulebooks check's known
  15-line FAIL baseline (10 DIFFERS, 5 seasons). Waits on the user's go to push.
- **3b live 2026-11-21 (pushed af417333; the user took all four recommendations)**; its story
(https://claude.ai/artifact/SCCquWVBtn7qhotipLmcyx). The design steps: [settings-r3b-spec.md](design-round/settings-r3b-spec.md),
[-first-view.md](design-round/settings-r3b-first-view.md), [-shape.md](design-round/settings-r3b-shape.md), and the check, its fixes and
what's open, [-check.md](design-round/settings-r3b-check.md).
- **Built:**
  - **The lock's states (157):** a line whose value is its state by effect, opened in place: before airtime open until it airs /
    locked early; after, the game's rule / open to everyone / locked for everyone (new: `lineupsLocked` after airtime, which
    GhostLogic.lateWindow honours). lockWrite takes `auto | locked | open`.
  - **Typed undos (rule 6):** EpisodeLockUndo, QuestionsUndo (`questionList`), BotUndo; pace through settingsSet; the freeze's
    toast uses its batch. Computer players taken out come back for 30 days.
  - **A15:** How long until a phase starts (`endPhase`, settled by settleIn); waiver timing real (claims close 6-48 h, who goes
    first, free agency). Others' lineups left out (the new app hides them until the lock whatever the setting says).
  - **A17:** `settings.newMoments` (start / next / vote; default by the show's format) and `settings.momentsFrom`, recorded on
    every rulebook sync (db/rulebooks.js recordAddedMoments) and read by ActiveRosterLogic.pointsFor (momentFrom). The vote:
    moment-votes.ts over stage_change_votes (`moment:<id>`), its route, the strip's quiet line and a sheet; the Commissioner's
    call (momentWrite) on a tie or a moment the rule placed. Only moments added from now on carry an entry.
  - **A16:** 164 (the Fantasy league base starts with replacements on); 165 (`settings.benchFill`, the first episode it fills
    from; on for new games, off for older ones; ActiveRosterLogic.benchFill/filledFor); 166 (GameSettings.missing, Make their
    pick / Set their lineup on a person's sheet; the lineup and pick routes take a Helper's).
  - **A runner's jobs on the strip:** backstageRead's `waivers` job (closing within a day, or teams short where windows open by
    hand, through what the runner has seen); RunnerLine under the strip.
- **Checks:** `npm test` 2530 of 2530; tests/moments-from.test.js and tests/bench-fill.test.js (new); scripts/dev-test/
  check-settings-r3b.js (new, 51 checks); check-episode-lock and check-game-settings moved to the lock's states (all pass);
  story-settings.js `--only=^r3b-` (14 frames). tsc clean; eslint at its known 4 errors.
- **Before shipping:** compare-totals on a fresh backup (scoring changed: momentFrom and benchFill, both inert without their
  settings) and the long checks once.
- **Open, noticed:** "filled for you" isn't said on the reveal or the lineup yet; the night plate's Lock now for runners isn't
  built (choice 4 on the story); a moment's points changed mid-season still count from the start (choice 2); How long's Ends is
  still a native select (Round 4's ripple).

**The original scope:**
  - Your settings as Round 0 decided: groups with their values, plus "Your shows, couches and games". The hub's gear opens it.
  - Notifications everywhere they're set: on You, a show, a couch, a game, the push itself and the bell. Each choice carries its
    "what you'll still get" line, and the kinds read as off while this phone is.
  - C1's "When results show" at the account level.
  - C2–C13, and the additions A3 and A5.
  - BACKLOG 237: signing out turns off this phone's notifications.
  - Round 0's names throughout.
- **The bar:** PFD 80 or more and Impeccable 32 or more out of 40, on the built screens. Both checks run once, with independent
  reviewers, then one batch of fixes.
- **Situations.** A player on one couch (alex), on two couches (alex and casey), solo, someone who only watches, a runner, the site
  admin. Notifications off, on, blocked, and an iPhone without the app installed. An account that only uses Google. Someone who
  follows a sport.
- **Backend, if the design calls for it.**
  - The guard reading C1's one setting.
  - Chat notifications per couch (A9).
  - Muting a show (A6).
  - My phones (A3), and deleting your account (A2).
  - "Changed elsewhere": a read gathering what you've changed.
- **Checks.** check-new-settings.js, check-new-notify.js, check-new-sharing.js, check-keep-up.js.

### Round 2: a show and a couch, for you

**Merged and live 2026-11-21 (ce891ba2; migration 0448); the user's picks applied.** Its story:
(https://claude.ai/artifact/YMCNuwKciTJuGD91Q9XYrd).
- **The design process:** Intent's spec [design-round/settings-r2-spec.md](design-round/settings-r2-spec.md); PFD's first views
  [-first-view.md](design-round/settings-r2-first-view.md); Impeccable's brief [-shape.md](design-round/settings-r2-shape.md); the
  check, the fixes, what's open and the choices [-check.md](design-round/settings-r2-check.md).
- **Built:**
  - **A gear on every show's bar** opens "Your settings" for that show (`?page=you`, settings/show-page.tsx): Episodes you've watched
    (its value with the air date), When a new episode airs (C15: Ask me, Recommended · Mark it watched, asking first · Nothing),
    When results show here (A7: your default · after I've watched · straight away, asking first), Notifications (the Round 1 sheet),
    Hide this show from my couch (C17; not solo), then Leave all my games here (held) or Remove from my shows (Undo), last.
  - **The show's ⋯ is things to do only:** Backstage (until Round 3), the desk's row, Invite, Plan a watch along, How it works, the
    drafts, Recent changes, and a last row to your settings for the show. Everything else's sheet is gone.
  - **Where you are (C14):** titled Episodes you've watched; I've watched them all on top, moving only the mark; Keep me live gone;
    Save with Undo; the list opens at your boundary (a 30-episode season); "Aired · not seen yet".
  - **Mute:** Until the next episode first (the user's pick), each choice saying when it ends; mutes within the week read "until Tue 8 PM".
  - **A game's ⋯:** Where you are gone (C19); Leave this game, held (A11).
  - **The couch:** the hub names the couch it shows under the wordmark (C25), saved for your account; Your couches leads with the
    current couch and its Couch settings; Make someone else the owner (was Hand it on) asks first (C28).
  - **Add a show:** I'm up to date turns nothing else on; Keep me live gone (a new follow of an airing season starts at Ask); Hide it
    from my couch while on one (A8). Look up all N stays on by default (C21: already).
  - **The nudge (C22):** Don't suggest it, with Undo. **Show the score** says what it moves. **When results show** lists each followed
    show's new-episode choice as a link to its page, and on sports the games watched as if live, each with I've watched it (C24's list).
  - **Migration 0448:** `show_follows.results` (A7), `user_settings.hub_couch` (C25). The guard (guard.ts), due moves, the reveal
    mark (results-seen.ts), waiver pushes and the reminders (db/reminders.js) read a season's own results choice first.
- **Checks (2026-11-21, port 3018):** `npm test` 2513 of 2513; `scripts/dev-test/check-settings-r2.js` (new: the server half, 16
  of 16); the story's 23 situations (`story-settings.js --only=^r2-`). The browser checks that asserted the old ⋯, Keep me live and
  Hand it on were rewritten for the new homes, and pass whole: check-new-show-menu (48), check-new-settings (168), check-new-notify
  (187), check-new-sharing (87), check-new-backstage-ii (147). check-keep-up's where-sheet half works again (BACKLOG 70's stale part):
  54 pass, its one left a GIF read (below). Their remaining failures are outside this round's screens (below, Found in Round 2).
- **Left for later:** C23 (one way to follow a sport) and starting Watch it as if live from every finished game: the sports lane's
  files. C27 (Who can fill in results): with Backstage in Round 3. A10, A12: "not now".
- **3b live 2026-11-21 (pushed af417333; the user took all four recommendations)**; its story
(https://claude.ai/artifact/SCCquWVBtn7qhotipLmcyx). The design steps: [settings-r3b-spec.md](design-round/settings-r3b-spec.md),
[-first-view.md](design-round/settings-r3b-first-view.md), [-shape.md](design-round/settings-r3b-shape.md), and the check, its fixes and
what's open, [-check.md](design-round/settings-r3b-check.md).
- **Built:**
  - **The lock's states (157):** a line whose value is its state by effect, opened in place: before airtime open until it airs /
    locked early; after, the game's rule / open to everyone / locked for everyone (new: `lineupsLocked` after airtime, which
    GhostLogic.lateWindow honours). lockWrite takes `auto | locked | open`.
  - **Typed undos (rule 6):** EpisodeLockUndo, QuestionsUndo (`questionList`), BotUndo; pace through settingsSet; the freeze's
    toast uses its batch. Computer players taken out come back for 30 days.
  - **A15:** How long until a phase starts (`endPhase`, settled by settleIn); waiver timing real (claims close 6-48 h, who goes
    first, free agency). Others' lineups left out (the new app hides them until the lock whatever the setting says).
  - **A17:** `settings.newMoments` (start / next / vote; default by the show's format) and `settings.momentsFrom`, recorded on
    every rulebook sync (db/rulebooks.js recordAddedMoments) and read by ActiveRosterLogic.pointsFor (momentFrom). The vote:
    moment-votes.ts over stage_change_votes (`moment:<id>`), its route, the strip's quiet line and a sheet; the Commissioner's
    call (momentWrite) on a tie or a moment the rule placed. Only moments added from now on carry an entry.
  - **A16:** 164 (the Fantasy league base starts with replacements on); 165 (`settings.benchFill`, the first episode it fills
    from; on for new games, off for older ones; ActiveRosterLogic.benchFill/filledFor); 166 (GameSettings.missing, Make their
    pick / Set their lineup on a person's sheet; the lineup and pick routes take a Helper's).
  - **A runner's jobs on the strip:** backstageRead's `waivers` job (closing within a day, or teams short where windows open by
    hand, through what the runner has seen); RunnerLine under the strip.
- **Checks:** `npm test` 2530 of 2530; tests/moments-from.test.js and tests/bench-fill.test.js (new); scripts/dev-test/
  check-settings-r3b.js (new, 51 checks); check-episode-lock and check-game-settings moved to the lock's states (all pass);
  story-settings.js `--only=^r3b-` (14 frames). tsc clean; eslint at its known 4 errors.
- **Before shipping:** compare-totals on a fresh backup (scoring changed: momentFrom and benchFill, both inert without their
  settings) and the long checks once.
- **Open, noticed:** "filled for you" isn't said on the reveal or the lineup yet; the night plate's Lock now for runners isn't
  built (choice 4 on the story); a moment's points changed mid-season still count from the start (choice 2); How long's Ends is
  still a native select (Round 4's ripple).

**The original scope:**
  - This show: its ⋯, the episodes you've watched, "When a new episode airs".
  - Add a show's "where are you" step.
  - Sports: Show the score (say what it moves: today it moves your mark for the whole week, on every season with that game ✓),
    Watch it as if live, following a team.
  - This couch: its home, and the hub's switcher.
  - C14–C28; A6–A12 as picked.
  - Mute's first choice: "Until the next episode" (the user's pick on Round 1's story, 2026-11-20), then the clock's three.
- **Situations.**
  - The lenses: own pace, live, a sport whose scores show live, a story show, solo.
  - Behind, caught up, a finished season, a 30-episode season.
  - Two couches; an owner and a member.
- **Backend, if the design calls for it.** C15's choice (per season, or per show across seasons). Leaving one game (A11). The hub's
  couch saved per account. Privacy per couch (A10).
- **Checks.** check-keep-up.js, check-new-couches.js, check-where-everyone.js, check-sports-couch.js.

### Round 3: running a game

**Split in two (2026-11-21, the main session's call: about 4,000 lines of Backstage screens and a new feature).**

**3a built 2026-11-21 (branch settings-plan); waiting on the user's review** of its story
(https://claude.ai/artifact/53oCgbQkJdW1e6RARGWP73; two choices at its end). PFD 74 (bar 80) and Impeccable 32/40 (bar 32) after
one batch of fixes.
- **The design process:** Intent's spec [design-round/settings-r3-spec.md](design-round/settings-r3-spec.md); PFD's first views
  [-first-view.md](design-round/settings-r3-first-view.md); Impeccable's brief [-shape.md](design-round/settings-r3-shape.md); the
  check, the fixes and the choice [-check.md](design-round/settings-r3-check.md).
- **Built:**
  - **Manage this game** (Round 4's game settings page, grown; `?page=game-settings&game=`): its jobs (a join request, a draft to
    set up, nobody to play yet, an open waiver window), this episode's lock, How it plays (team size a real control before the
    draft, C40; Replacing people who leave as its rule, C32), Who's playing (per game, C35: roles game by game, Remove from this
    game held, A14; computer players, C36), This season's rules on this couch (the rulebook, Freeze rules and joining, C37, and
    Recent changes, C41), then This game: Rename (A13) and Stop (one Stop, C38). Doors: a gear on the game's bar and the game's ⋯
    first row, for whoever runs it.
  - **Games you run** at Backstage's address (C29): what needs you, the games (type and next date), Archived only to bring one
    back; Results, Waivers and the rulebook are pages a game opens; Recent changes is the couch's as before. Members & roles and
    the old Game settings list are gone (members.tsx deleted). The show's ⋯ row is Games you run here, with a dot while a job waits.
  - **Results** (C27, C30): no runner jobs for them (the bot settles); a runner's fix is a link on each episode's page.
    Remind them (C31): gone from the screen (and its route and push from the code, 2026-12-23).
  - **Words:** Helper; They ask first; Start a game's waiver words (Whenever one goes home · When your team is short · In set
    windows; Relaxed · Standard · Strict; Claims close; Fewest points); the draft room's A clock on each pick and Someone away; no
    "Add it in Backstage". Change lines say Helper (the desk's own words wait for Round 5).
  - **Server:** rename trims and caps at 40; removeMember takes one game (`league`).
- **Checks:** `npm test` 2523 of 2523; `scripts/dev-test/check-settings-r3.js` (new, 16 of 16); 16 browser checks moved to the new
  homes (check-game-settings, -new-backstage, -new-backstage-ii, -backstage-remind, -new-computer-players, -new-show-menu,
  -new-couches, -hold-touch, -new-start-game, -episode-lock, -new-draft, -new-settings, -new-shell, -own-pace-live, -phone-back,
  -new-studio); every changed step passes.
- **The user's picks on the story (2026-11-21), built:** keep the gear; the waiver week moves onto Manage this game now. The open
  week is a job that opens in place (who's picked, Pick for them, Run now, Change or Turn it off). Replacing people who leave opens
  in place (this week, the last run with Undo, the feel and Fine-tune, What players see), and its value says how windows come.
  Pick for them is on a person's sheet while a window is open, for a Helper too. Backstage's Waivers page is gone; its address
  lands on Games you run. Detail: design-round/settings-r3-check.md, "The user's picks, built"; decisions.md. Story:
  https://claude.ai/artifact/6CR3eNJ5sZ2uRXfJMRUtfN.
  - **Checks:** `npm test` 2523 of 2523; tsc clean; eslint shows only its four known errors.
  - **Browser checks:** check-game-settings (new waiver-week steps), check-new-backstage-ii (its Waivers part moved to Manage this
    game) and check-waiver-start all pass at 390. check-explorer-page's Waivers step and check-new-studio's list are moved but not
    run: the explorer needs UI Atlas on the main app.
  - **Not passing, not this change:** check-new-draft fails in its draft-room half ("Schedule the … draft" job words; the ticker
    after Start), before its moved Pick for them step. check-game-settings now covers Pick for them.
- **Left for 3b:** A15 (options after the start), A17 (the vote), typed undos (rule 6), A16's 164/165/166, a runner's jobs on the
  strip (the lock on episode night, a join request, a waiver window that's due; BACKLOG 157).
- **Found in 3a, left:**
  - check-episode-lock: after Override goes back to Auto, a new Episode 6 pick is still accepted (the API half; not this round's
    screens; may be a real lock bug or older). Who takes it: the next session touching the lock (3b).
  - check-own-pace-start, -phase-starts, -questions, -spans read each game's details from the old Game settings list, which stopped
    showing them in Round 4 (2026-11-19): probably already broken; BACKLOG 70's stale-check work.
  - A person's colour differs between Manage this game and Waivers (waivers.tsx passes `userId ?? playerId`): Round 4's ripple.
  - The studio sweep measured Who's playing's "You" tag at 1.1:1 (likely a misreading of a small tag; the frames show it legible):
    look again in Round 4's ripple.

**3b live 2026-11-21 (pushed af417333; the user took all four recommendations)**; its story
(https://claude.ai/artifact/SCCquWVBtn7qhotipLmcyx). The design steps: [settings-r3b-spec.md](design-round/settings-r3b-spec.md),
[-first-view.md](design-round/settings-r3b-first-view.md), [-shape.md](design-round/settings-r3b-shape.md), and the check, its fixes and
what's open, [-check.md](design-round/settings-r3b-check.md).
- **Built:**
  - **The lock's states (157):** a line whose value is its state by effect, opened in place: before airtime open until it airs /
    locked early; after, the game's rule / open to everyone / locked for everyone (new: `lineupsLocked` after airtime, which
    GhostLogic.lateWindow honours). lockWrite takes `auto | locked | open`.
  - **Typed undos (rule 6):** EpisodeLockUndo, QuestionsUndo (`questionList`), BotUndo; pace through settingsSet; the freeze's
    toast uses its batch. Computer players taken out come back for 30 days.
  - **A15:** How long until a phase starts (`endPhase`, settled by settleIn); waiver timing real (claims close 6-48 h, who goes
    first, free agency). Others' lineups left out (the new app hides them until the lock whatever the setting says).
  - **A17:** `settings.newMoments` (start / next / vote; default by the show's format) and `settings.momentsFrom`, recorded on
    every rulebook sync (db/rulebooks.js recordAddedMoments) and read by ActiveRosterLogic.pointsFor (momentFrom). The vote:
    moment-votes.ts over stage_change_votes (`moment:<id>`), its route, the strip's quiet line and a sheet; the Commissioner's
    call (momentWrite) on a tie or a moment the rule placed. Only moments added from now on carry an entry.
  - **A16:** 164 (the Fantasy league base starts with replacements on); 165 (`settings.benchFill`, the first episode it fills
    from; on for new games, off for older ones; ActiveRosterLogic.benchFill/filledFor); 166 (GameSettings.missing, Make their
    pick / Set their lineup on a person's sheet; the lineup and pick routes take a Helper's).
  - **A runner's jobs on the strip:** backstageRead's `waivers` job (closing within a day, or teams short where windows open by
    hand, through what the runner has seen); RunnerLine under the strip.
- **Checks:** `npm test` 2530 of 2530; tests/moments-from.test.js and tests/bench-fill.test.js (new); scripts/dev-test/
  check-settings-r3b.js (new, 51 checks); check-episode-lock and check-game-settings moved to the lock's states (all pass);
  story-settings.js `--only=^r3b-` (14 frames). tsc clean; eslint at its known 4 errors.
- **Before shipping:** compare-totals on a fresh backup (scoring changed: momentFrom and benchFill, both inert without their
  settings) and the long checks once.
- **Open, noticed:** "filled for you" isn't said on the reveal or the lineup yet; the night plate's Lock now for runners isn't
  built (choice 4 on the story); a moment's points changed mid-season still count from the start (choice 2); How long's Ends is
  still a native select (Round 4's ripple).

**The original scope:**
- **Scope.**
  - Backstage's fate, carried out and renamed.
  - Manage this game: Round 4's page, grown.
  - The couch-and-season section, and a runner's jobs on the strip.
  - Changing a game once it's under way: A17's setting and vote, over the tier-2 preview.
  - BACKLOG 157 (the lock's three states) and A13–A18.
  - Start a game's words, matched to these (with the redo plan's E3 lane).
- **Situations.**
  - People: the Commissioner of three games (alex); a Game admin (riley); a casual starter with one game.
  - Seasons: a busy season of short games (57 finished); a game mid-draft; a finished game.
  - Shapes: own pace with exclusive teams; a sport; a staged game.
- **Backend, if the design calls for it.**
  - Real Undo for the lock, pace, the questions, the freeze, who fills in results and computer players (typed undos instead of
    plainChange).
  - A read of one game's settings: today it reads every game.
  - A15's options after the start; A11's route.
- **Checks.** check-game-settings.js, check-new-backstage.js and -ii, check-backstage-remind.js, check-new-couches.js (join
  requests), story-game-settings.js.

### Round 4: the words and the ripple

**Live 2026-11-21 (pushed 03730f59; the user took the recommendation: Recent changes keeps its name)**; its story
(https://claude.ai/artifact/5mLdnBLiwQik8SiK3BifEz; one choice at its end). A words round, so Impeccable alone (DESIGN-PROCESS.md, "When
not to use them"): `clarify` for the spec and glossary ([design-round/settings-r4-spec.md](design-round/settings-r4-spec.md)), one
independent `critique` of the built frames (29/40), one batch of fixes, one confirming look. Frames: `.ui-atlas/stories/settings-r4/`
(story-settings.js `--only=^r4-`; before, after, and ripple for the shared parts' other homes).
- **Built:**
  - **One set of words** (the spec's glossary): Start a game's waiver feels as Relaxed · Standard · Strict, with the Recommended tag
    under Standard; its Who can join line in Manage this game's words; describe.js's details (Replacing people who leave, the
    replacement words, Freeze rules and joining, the draft's clock); Fewest points / Most points first; Customize the rulebook (was
    Make it ours); Frozen for the season (was Locked down); they ask first; the draft room's Use their list; the waiver job's
    "Replace who's out when your team is short"; Standard's line without the retired "wait for a window"; honor (US, as Customize).
  - **Old homes followed:** the join-request, late-joiner and handed-on pushes open Manage this game or Games you run and say so;
    errors name Manage this game (delete, the freeze, a computer player's seat, Customize first); the tab's title is Games you run;
    a show change says This season's rules; the desk's Setup note.
  - **One Recommended tag** (src/new/ui/recommended.tsx): the muted caps word, no fill, on Your settings' rows, Manage this game's
    choices, the desk's cards, Who can fill in results, the draft room, and Start a game's segmented controls (`rec`).
  - **One confirm pattern:** the guard sheet's way out is Not now, as the hold sheet's ("Not yet" is Tonight's answer to "Seen
    it?"); Leave the pool is a hold saying the picks, calls and streak are deleted for good; Customize the rulebook? has Not now.
  - **BACKLOG 243:** How it plays says when a moment the show adds counts (the game's choice, else the show's default, read once a
    season by season-games.ts) after the points, and the bench rule after the lineup's lock ("From Episode 6, if a starter goes home
    and nobody changes the lineup, the first on the bench starts.").
  - **Start a game:** Lineups hidden is gone (it did nothing: the app hides others' lineups until the lock anyway). **A bug:** once
    Waivers was turned off it couldn't come back on, and showed the schema's rule as its reason (its window said every 1 episode).
- **Checks:** `npm test` 2544 of 2544 (tests/settings-r4-words.test.js new); tsc clean; eslint at its known 4; `next build` in
  rfl-merge. Browser checks at 390: check-new-backstage-ii, -new-our-scores, -settings-r3b, -new-solo and -game-settings all pass;
  check-new-ours fails one line about the episode page's order, the same on master's code (BACKLOG 70). No scoring change, so no
  compare-totals or golden; no migration, so no Neon rehearsal.
- **The ripple, checked:** a face's colour is the same on Who's playing and the waiver week (3a's note compared two fixture runs,
  whose accounts are new each time); Who's playing's You tag is a bone tag with ink, legible (3a's 1.1:1 was a misreading); How
  long's Ends stays the native select (the phone's picker for a long list); the desk's cards and the moments choice re-rendered.
- **Open, noticed:** Your settings' "Chosen" beside a switch drawn off until notifications are on (Round 1's design; the critique
  flagged it); Start a game's "Fantasy league" is How it plays' "Weekly Lineup" (the wizard's naming); Who can join's picture
  differs between Start a game and Manage this game; the desk's value lines say "· recommended" in words and its research page
  still says an unsure answer "waits in each couch's Backstage" (Round 5); two people on a couch can share a colour (BACKLOG 246);
  "filled for you" (BACKLOG 238) is still the reveal's.
- **Choice for the user:** Recent changes keeps its name (Round 3's shape had assumed "Changes in these games").

**The original scope:**
- **One set of words.** Start a game and a running game use the same words. One Recommended tag. Every confirm moves to the one
  pattern.
- **Everything that pointed at the old homes follows.** How it works, the tour, and the pushes and toasts that use the old names
  ("…from Backstage", draft-words.ts's "Add it in Backstage").
- **A ripple check.** Re-render whatever uses a part that changed.

Rounds 1–3 do their own words, so this is the sweep for whatever's left.

### Round 5: the site admin's desk (later)

When you want it:
1. One results model, explained once (C44–C45).
2. One Research bot page (C46).
3. Rare switches out of Settings (C47–C48).
4. Literal names ("Site admin", "To do", "Search", "Site settings").
5. One way to save.
6. Hidden things made findable (A20, View as).
7. A game's settings on its desk page (A19).
8. Then the desktop layout (BACKLOG 197).

## Backend that may be called for

Each only if its round's design needs it:

| Change | For | Round |
| --- | --- | --- |
| A per-show results choice (a `show_follows` column), read by the guard alongside or in place of `show_results_immediately` and `keep_up` | C1, C15, A7 | 1–2 |
| Chat notifications per couch (a column on `couch_members`, or a key in `notification_prefs`) | C26, A9 | 1 |
| Mute a show until a time (`notification_prefs.shows` with an until) | C16, A6 | 1 |
| Your phones: list them, delete one, sign out everywhere (Better Auth's sessions, `push_subscriptions`) | A3 | 1 |
| Delete my account, self-serve (the desk's deleteAccount, with a hold) | A2 | 1 |
| Leave one game (a route over the existing takeOut) | C18, A11 | 2 |
| The hub's couch saved per account (`user_settings`) | C25 | 2 |
| Privacy per couch (a table, with the account's switches as its default) | A10 | 2 |
| Typed undos for the lock, pace, questions, freeze, who fills in results and computer players | rule 6 | 3 |
| A read of one game's settings; rename a game; remove one person from one game | A13, A14 | 3 |
| The safe options after the start, through settingsWrite's whitelist and the engine's change rules | A15 | 3 |
| Drop columns: `share_ratings` (BACKLOG 199); `ui` and `ai` after their controls go; `results_by` after 168 | C8, C10, C44 | any migration that's going out anyway |

## Fix now, apart from the redesign

These went to the backlog's "Now" as 233–237 (232 renumbered 237 at the merge: the sports lane took 232). Any session can take them:
- 237: signing out leaves the phone getting your notifications.
- 233: a Game admin can undo a Commissioner's settings and role changes.
- 234: Game settings' Recommended is hard-coded.
- 235: the results-to-fill-in push is moot.
- 236: Where you are points to a heading that doesn't exist.

## Checks, fixtures and the story

- **Fixtures.** Every row is zt-keyed, with an up and a down.
  - new-fixture.js: alex owns the couch and runs the three Survivor games; riley is a Game admin; jordan plays; sam is behind;
    casey is on a second couch with alex.
  - solo-fixture.js, streaming-fixture.js, hub-fixture.js (finished seasons), guide-fixture.js, notes-fixture.js.
  - short-games-fixture.js: a busy season.
  - A sports couch: check-sports-couch.js's fixture, or nfl-slate-fixture.js.
- **The frames.** census-app.js already shoots settings-alex, settings-notify, hub-profile-menu and backstage-alex. Extend it with
  a settings set, or write story-settings.js after story-game-settings.js: situations by id, `--only`, before and after, a missing
  selector skipped rather than failed.
- **The checks:** each round lists its own. Never run two checks on the zt_nd fixture at once. Run the long checks once a round,
  last.

## What you decided (2026-11-20)

You took every recommendation, added A5, and settled C8 after a talk:
1. **The cuts:** all of them. C8 goes further than proposed: Grok goes too, so the Ask an AI sheet has one ChatGPT link plus
   "Copy the question". C1 (the one results choice) and C29 (Backstage) are still shown in Round 0 before they're built.
2. **Backstage:** A. Retire it, so each game has Manage this game.
3. **The order:** You, then a show and a couch, then running a game, then the words, then the desk.
4. **The adds:** as listed under "Missing settings to consider" (A5 added).
5. **The names:** Round 0 proposed them, and you took all four (below).

**And on Round 0's story (2026-11-20):**
- Shape 1, with Your settings' first view as groups.
- One gear on every bar.
- The names: Manage this game (Games you run); Helper; Relaxed · Standard · Strict; Skip possible spoilers.
- Polish belongs to the built screens, not another grey-box pass, so Round 1 carries the bar.

The record is design-round/decisions.md, 2026-11-20.

## Not in this plan

- The Start a game wizard (redone 2026-11-19), except that its words should match a running game's (Round 4).
- The tour and first run, beyond their words and defaults where they set something Settings also holds (where you are, your
  account's name and email).
- Studio, the light theme, as a design (BACKLOG 196).
- AI access and money (BACKLOG 113, tabled), and so One tap and Autopilot.

## Noticed, not fixed

Left for their round:
- **Round 1:** all four done in Round 1 (the classic line and the bell's line rewritten; a switch reads on only while every
  type is; the push, phones, mute and couch-chat routes refuse while acting as someone, the follows and /api/me/settings routes
  left for Round 2; the lab's pointer gone).
- **Found in Round 1, left:**
  - check-keep-up.js's where-sheet half looks for `[data-following]`, gone since the one-episode-at-a-time rebuild (BACKLOG 70).
  - check-new-notify expected one push for a settled flag; results-settle (live) also tells players their results changed. The
    check now picks the flag's own push.
  - `npx eslint src` has four errors in files Round 1 didn't touch (ui/use-sheet-swipe.ts, game/formats/format-timeline.js,
    show/game-page.tsx, show/lineup-sheet.tsx).
  - The hub picture sheet's "Your best show" draws a show with no art with its name twice (story-situations' OVERLAP), as before.
- **Round 2:** Where you are's Undo, Watch privately's pointer and offering it with no couch: done in Round 2. Left: Leave the pool
  deletes for good behind a plain confirm (the solo pool's page, not touched this round).
- **Found in Round 2, left:**
  - The follows route and /api/me/settings still accept writes while acting as someone (Round 1 noted it for this round); acting
    as someone is meant to make moves for them, so whether their spoiler and follow settings are theirs alone is a question for
    Round 5 (the desk), not changed here.
  - push-events.ts's league-only path (a league with no season) reads only the account's results choice: it has no season to ask.
  - Failures in checks this round updated but whose cause is outside its screens: check-new-backstage stops at "Use Grok instead"
    (Round 1 removed Grok); check-new-plans' Tonight plates and the guide's Watch along tag (4); check-new-couches' Who can join
    Undo in Game settings (1); check-new-watching's two Add a show search rows (its own season's picker, and a finished season
    listed twice); check-new-draft's and check-keep-up's "no page errors": the episode GIF read asks for an episode right after
    the mark moved back past it (a harmless 403). Stale-check work for BACKLOG 70.
- **Round 3:**
  - "Every N" waiver windows with no N.
  - "Set in the draft room" for a team size the room can't set.
  - "The draft needs its cast · Add it in Backstage".
  - A "Till <phase>" game reading "to the season's end".
  - A runner whose games are all archived can't reach Bring a game back.
  - Needs you asking for results on seasons the bot runs.
  - The results captions naming three fixed games.
- **Round 5:**
  - "ChatGPT" written in when the bot asks Claude.
  - Three Undos the server keeps but no toast offers.
  - Date pickers forced dark in Studio.
  - Three Inbox rows that lead nowhere useful.
- **Docs:** HANDOFF.md's Production list and BACKLOG 185 said the desk's tie-break stays off; it has been on since 2026-11-20.
  Both corrected (185 in Round 3's change, HANDOFF's line in Round 4's).

## Keeping this plan true

- Each round records its decisions in design-round/decisions.md, and updates this Status line and its own section.
- A cut or add that's decided gets its result in its table ("done in Round N", or "kept: why").
- When the plan finishes: its row in PLANS.md moves to Done, and live leftovers go to the backlog with new numbers.
