# Plan: a sport is a show, built (Casual first, Round 1)

> **Status (December 31, 2026):** live since November 29 (bf544832); a league's pages have been drawn again since (release 5, 5.13).

The user, 2026-11-29: "Let's do the views first then reddit." The design is Round 1, approved: approach B (motion, 2026-11-27), the
open questions answered "yes to all" on 2026-11-29 (decisions.md: a tap on a side starts the couch's one-game Pick'em; four tabs).
Branch `casual-backend`, after the sports live view (PLAN-live-view.md slices 1-2); Reddit (its slices 3-4) comes after this.

## Read first

- The design: docs/design-round/casual-r1-spec.md (the screens, the drill tree's verdicts, the build steps), casual-r1-first-view.md,
  -shape.md, -check.md; the mock .impeccable/mocks/casual-r1/ (B), story https://claude.ai/artifact/BDYDrDs5Y4BG8EgDsfFxj9.
- The backend steps it needs: docs/PLAN-casual-backend.md 1.4 (chances), 1.6 (TBD times), 1.8 (the couch's split), 3.1 (a call
  from any game card), 3.3 (the rest of a week), 3.4 (lengths as data), 3.6 (suggestions).
- Today's screens: src/new/screens/league-page.tsx (This week), league-scores.tsx, league-standings.tsx, league-games.tsx,
  league-chat.tsx, team-page.tsx; src/new/sports/ (the scorebug, the game's sheet in team.tsx, the calls and rivalries).

## Slices (each its own commit; tsc, eslint and the focused checks per slice)

Done: slices 1 and 2 (2026-11-29, one commit). The card: `src/new/sports/game-card.tsx` (GameCard; the pill fills by a scale from
the tap, transform and opacity only). The call: `POST /api/sports/call` (calls.ts pickCall's `anyone`: no fan's call first, no call
that stands once backed; named "Call it"), `useGameCall`; solo, `useOwnPick`. This week (league-page.tsx ThisWeek): Your move, Your
games here, the victory lap (until slice 5's Suggested), Your teams (On now · N), the couch's teams (folded after three), Every team
(the Standings tab's table, until slice 3 gives its rows the team's schedule). The couch table, the rivalry and calls cards and
Rivalries this season left This week. Checked by `scripts/dev-test/check-sport-week.js` (15 checks; a stand-in league,
football/zt-week).
Done: slice 3a (2026-11-29). The tabs are This week · Schedule · Games · Chat (routes.ts LEAGUE_TABS; an old Scores or Standings
link redirects to Schedule). Schedule is league-scores.tsx: the week or day switcher, chips All · Your teams · Couch's, the games a
day at a time as game cards (league-page.tsx `useGameCards`, shared with This week; a card's top line opens the game's sheet).
Left for 3b: one team's schedule (football by week with the bye; a daily sport's month calendar with series bands), the team page
going, This week's team rows opening it, and the division or conference picker.
Done: slice 3b (2026-11-29). No team pages: `paths.team` is the league's Schedule with `?team=` (team-page.tsx TeamSchedulePane: Every
team back, Follow, the team's head, the season, its schedule); the old team route redirects there; This week's Every team rows open
it. A daily sport's team opens on its month, Sunday to Saturday, each series a band in the opponent's colour, the month's list under
the calendar. Checked in check-sport-week.js (a ZT baseball league with a three-game series; 23 checks in all).
Done: slice 4, its screens (2026-11-29). A game's sheet (team.tsx GameView): Start a game on, shortest first (This game, The series,
the week's or day's games, the team's season last), each into Start a game with the length filled; its type tiles and one-tap
start went (a call is the card's pill). The series sheet (sheets.tsx SeriesSheet, SportsView "series"): its games, each with its
day, and Start a game on this series; opened from a series row in the team's month list. Checked in check-sport-week.js (28).
Done: slice 5's Suggested (2026-11-29). This week's Suggested (league-page.tsx Suggested): at most two, worked out on the page from
what it reads (two couch members' teams meeting: call it together; a friend's call on their team's game you haven't called: back it
or fade it; your team's season not called: the season call's row), each pointing at its card or holding the season call, each
dismissible for good: `/api/sports/suggested` and migration 0459 (sports_suggestion_dismissals), applied locally only. The victory
lap stays its own card above. Checked in check-sport-week.js (31). Left of slice 5: ESPN's chance as the underline (1.4), the bye in
words, a day of several games as a suggestion, and the Games tab's repaint.
Done: TBD times and the season series (2026-11-29). A game whose time ESPN hasn't set says its day and TBD (the week's card, a team's
schedule). The series sheet says the season series ("Yankees lead 2–0": this regular season's finals against them, from the team's
schedule; not said to someone hiding sports scores). The Schedule's division or conference picker. Checked in check-sport-week.js (40).
Story of slices 1-5: https://claude.ai/artifact/Ji5vueqN5r4ZY6p8AMzFLa (real renders at 390, before and after); waiting on the user's look.

1. **The game card and a call in a tap.** One card for This week, Schedule and the sheets: two rows, a side each (mark, name,
   record), the score or nothing, a pill a side; above them the day, time, channel and the line in words. Before kickoff a tap on
   a pill is your call: the first on the couch starts the couch's one-game Pick'em on that game and answers it, a later one joins
   it, your side again takes it back (backend 3.1, `POST /api/sports/call`); solo, your own call. After a call the pills carry the
   couch's split (backend 1.8). Live: score, period, clock, down; pills locked. Final: the winner bold, your call ✓ or ✗. Hidden
   scores: Started 3:00 PM with an eye; calls stay. Check: check-game-call.js (two members tap, one game; take-back; solo; the lock
   at kickoff).
2. **This week, in the spec's order.** Your move (the strip's plate; a call due is the card itself); Your games here (three
   descriptors, where you stand, shortest first, folded after three); Your teams' cards (the live one leading on game day); the
   couch's teams' cards with each fan's nameplate (folded after three); Every team, standings-style in the league's groups with a
   Division · Conference switch and the couch's nameplates, a row opening that team's schedule. Nobody following: the ask above the
   list, Follow on each row. Solo: no couch parts.
3. **Schedule, replacing Scores and Standings; no team pages.** The league's by week (football) or day (daily sports), filter
   chips All · Your teams · Couch's and a division or conference picker; one team's (a team row, the picker): its head (record,
   Follow, its fans), football's season by week, a daily sport's month calendar (Sunday to Saturday) with each series a band, the
   month's list under it. The tabs become This week · Schedule · Games · Chat; the team route opens the filtered schedule.
4. **The game sheet, the series sheet, lengths shortest first.** A game's sheet: the card large, where to watch, the line, Start a
   game on its lengths shortest first (backend 3.4's ladder: one game, the series, the day or week, the rest of a week (3.3), a
   month, the playoffs, the season last and plain); the series sheet (its games, Start a game on this series). The live game's
   sheet keeps Watch along (PLAN-live-view.md).
5. **Suggested and the small adds.** At most two suggestions, dismissible, fitting this week (backend 3.6: rivalries, a fan's call,
   a day of several games, the season call), replacing C1-C4's built-in cards; ESPN's chance as the underline (1.4); TBD times (1.6);
   the season series, standing in words, the bye. The Games tab repainted (three descriptors, shortest first).
6. **The story**: real renders at 390 of the spec's situations (game day, midweek, scores hidden, solo, nobody following), the
   Schedule (NFL by week, MLB's calendar with a series), the sheets; before and after. Published as an Artifact; then pause.

## Noticed, not fixed

- ~~check-sports-couch.js checks the page before this plan~~: moved to the new pages 2026-11-29 (This week's cards, Schedule, Every
  team, a team's schedule, Start a game on from a card's sheet); its API half passes whole. Two of its browser checks fail for reasons
  older than this plan: "no page errors" catches its own refused league-art request (a 400 it sends on purpose), and "Settings: Sports
  scores too, on" looks for a `data-setting` attribute the settings overhaul renamed. For whoever owns those.
- ~~Migration 0459 needs the push's rehearsal~~: 0457-0463 rehearsed 2026-11-29 on a fresh copy of production (Neon branch
  rehearse-casual-2026-11-29): all applied, [check] all good, rulebooks backfilled, game-specs PASS, the rulebooks FAIL baseline
  unchanged (15 lines). The rollback snapshot (pre-) is taken at the push.

- Slice 4's ladder is the lengths Start a game already takes (one game, a run of games, the league's slate, the team's season):
  backend 3.4's ladder as data, 3.3's rest of a week begun, a month and the playoffs on the screen are still to build; until then
  The week's games starts on the slate's next week to begin (BACKLOG 266's mismatch).
- A series band isn't tappable itself (4 px); the row in the month's list under it opens the series sheet.
- The game's sheet still leads with the scorebug, not the card drawn large.

- A team's schedule shows two Follow buttons (the league's on its bar, the team's on the pane): the story should judge it.
- Football's team schedule is grouped by month with its byes, not labelled by week as the spec draws it (steelers.com's list).
- The standings' splits (home, road, division) left the row and aren't yet in the team's head, where the spec moves them.
- ~~The division or conference picker on the league's Schedule isn't built~~: built 2026-11-29 (league-scores.tsx: a fourth chip naming
  the one chosen, its sheet listing each conference, its divisions and their teams' marks, a mark opening that team's schedule; the
  choice holds across weeks). The chip row scrolls sideways at 390 once a division is chosen (the chip scrolls itself into view).
- team-page.tsx's TeamPageScreen and TeamBar are no longer rendered (the route redirects); remove with slice 4's sheet work.

- check-sports-couch.js's This week checks (the couch table, a rivalry card, the calls card) describe the page before slice 2; they
  move with slice 3's tabs (Scores and Standings go too).
- The couch's split shows on both pills and in the bar under them: the spec draws both; worth a look in the story.
- The stand-in leagues have no standings (fake-espn's `standings` option), so Every team says ESPN has none in the checks.
