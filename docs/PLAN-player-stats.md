# Plan: picking by the numbers (the people's stats, for sports and shows)

> **Status (2026-11-30): a plan with its design drawn, waiting on the user's look.** It combines five older stats plans into one, on
> today's app (Make a game, a sports game's own page, the league's pages). The design went through the human walkthrough session:
> the walk as it is (WALKTHROUGH.md round 15), Perception-First Design, the journey
> ([design-round/stats-pick-journey.md](design-round/stats-pick-journey.md)), an interactive mock built on real data
> (`.impeccable/mocks/stats-pick/`, local), and its paths walked on the mock (31 of 31 steps as expected after one fix). Nothing is
> built in the app. The open questions are at the end.

## Why

The user, 2026-11-30: "This new sports athlete stats page is obviously very important for the sports section, but I also really like
it to be similarly applied for shows too since it can inform a user before every decision (and casual players can just think 'welp,
ill pick the person with the best stats, no nuance because im not deeply informed but this will get me at least an informative
decision'). That being said, shows should also have some kind of face plate view similar to what we have because its a nice quick
overview of the cast (tribe makeup, pairs, team, etc)."

Earlier words it keeps: "peek at ANY stat and then go back to the pick you need to make itself" (2026-11-27); "The sports sorting is
still the best and most intuitive" (2026-11-26); "the main show's tab shouldn't have scoring from a particular game" (2026-11-15);
"what i cant be convinced against is the bio, what they hold, and properties on this view" (2026-11-16); "every cast photo opens
their stats" (2026-11-17); a row in the stats table picks (2026-11-29).

## What it replaces

| The old plan | Carried here | Dropped, and why |
|---|---|---|
| [casual-r1b-spec.md](design-round/casual-r1b-spec.md) (2026-11-27): the Pick · Stats switch | The switch; opening on the question's stat; the pick kept on both sides; rings on who can answer; a row picks; the last-5 chart; This game · Whole league; one stat, one name, one place | Its Make sheet (three dials, miniatures): Make a game replaced it. Its five-question tray ("Q2 of 5"): a made game is one question now (decisions.md 2026-11-30, "A game's title"); a sheet of several keeps the switch per question. Its Survivor chips (Challenges · Votes · Advantages · Tribes) and "TOP 3": a show's chips come from its own parts |
| [PLAN-casual-backend.md](PLAN-casual-backend.md) Phase 1.1–1.3 and 2.1–2.3 | The leaders read (ESPN by athlete), the game-log fallback, the qualifiers as data, the mark-held rule; a show's `from` (chips), `statOf` (a question's stat), track records | Team season stats (1.3) wait: no screen here needs them (the Team chip is left for later) |
| [casual-r1c-feasibility.md](design-round/casual-r1c-feasibility.md) | Its verdict (nothing infeasible) and its rules: chips from the show's own structure, never one show's words; leaderboards for counts, a track record for yes/no moments; grouping by groups, else the main property, else none; pairs as two faces; `danger` for who goes home | Scrubs and SNL's "the couch calls this one" (research decides now, and community scoring) |
| [PLAN-casual-first.md](PLAN-casual-first.md) Part C | A show's stats read like a sport's: one table, sorted by a tap on a column, a row opens the person, a game's points only inside a game | "One table part shared with the league's Standings": there's no Standings tab now (This week's Every team). C1 (grouped or one list) is answered: one list with the group as a tag, Faces for the grouping |
| [PLAN-new-design.md](PLAN-new-design.md) step 3 (live) | The read (`/api/seasons/[id]/stats`, accepted results only, at your mark), the Cast tab's face wall, the person sheet's bio, holdings, properties and chart | The 17-column table under the wall: the shared table replaces it, behind Faces · Stats |

Those plans' Status lines point here for these parts.

## The design (the journey has it whole)

- **One table part** for sports and shows: rank, face, name over team · position (or group), the sorted number big with a bar against
  the leader, two neighbours small, a ring when the row can be picked. Chips (a sport's categories; a show's own parts), a scope
  (This game · Whole NFL; Still in · Everyone), and one line saying what's counted and through when.
- **Its homes:** the league's new **Players** tab (This week · Schedule · Games · Players · Chat); the show's Cast tab behind
  **Faces · Stats** (Faces first: the wall, with a makeup strip on top: the groups' sizes in one bar, and pairs as two faces);
  every pick's **Stats** side.
- **At every pick:** **Pick · Stats** under the sheet's title. Pick shows each candidate's one number (the question's), best first,
  with a bar; a list's ring picks and its name opens the person; a show's face plates carry their number and pick on a tap. Stats is
  the table on that stat, rings on who can be picked, the pick shared. A pick that replaces another says so with an Undo ("Eric
  picked (was Devin)").
- **The person's page** (the athlete and castaway sheets, restructured): who they are (a castaway's bio, holdings and properties
  stay), form first (the last 5 games of the question's stat against their average; a castaway's episodes), the season line, every
  game, past seasons; from a pick, its foot picks them and Back returns to the pick as left.
- **Held, never hidden by accident:** a show counts through your mark ("Through Ep 3, as far as you've watched"); a sport you're
  hiding counts through the last game you've seen ("these count through Week 11 · Show the numbers").

The rules it holds to (Perception-First Design, R1 to R5): one number per person at a pick; sorted best first with a bar, the leader
in view; the pick's number and the table's sorted column are the same stat with the same short name; the server picks the default
stat per question, and looking and choosing are different taps; a person opened from a pick ends in that pick, recent form first,
nothing past your mark.

## Phases

Backend first: what a question is about, who can answer it and what's held are the server's, so the screens only draw.

**Phase 1. The numbers (server).**
1. **The league's leaders** (old 1.1): `leaders(league, season, category)` from ESPN's by-athlete statistics through `espn.ts` and
   `sports_cache` (cached hours, read when a screen opens, never polled), compact rows (id, team, position, headshot, the category's
   stats). Each sport's categories and qualifiers as data in its sport file (football 20 carries, 10 catches, 50 throws; a rate needs
   3 games: the mock showed a 1-in-1 receiver second without it). A line in HOSTING.md with its size.
2. **A player's games** (old 1.2): the game log from `game_lines`, ESPN's gamelog only where a game is missing; and a window ("Last 4
   weeks") from the same rows.
3. **What a question is about** (old 2.2, `statOf`): each pick's stat and direction from its spec (a pool's counted stat a game, an
   over/under's stat, "most X", a survival pick's `danger` moments, fewest first). The candidates come back with it, sorted, each
   with that number and whether they can be picked (out, injured, used, not in this game).
4. **A show's chips and short names** (old 2.1 and 2.3): each stat's part of the show (`from`: a segment, a twist, a way out, Any
   time) for the chips; a two-word name for each moment (research writes it, the desk can change it); a track record for a yes/no
   moment.
5. **Held at your mark** (both): a show's stats through `seenThrough` (today's rule); a sport's, for someone hiding a game, through the
   last game they've seen (pick-stats.ts's kept-games rule, extended to the leaders and the logs).
6. **Before anything's happened:** last season's line (athlete-history has it) labelled "2025"; a rookie unranked at the foot; a
   show before Episode 1 says the numbers start after it.
7. **The research gap** (found making the mock): the test season's research records few Tribal votes, so "Had votes" is mostly 0.
   The research prompt asks for every vote at every Tribal Council (and each show's like moments), so the counts are whole.

**Phase 2. The parts.** `StatsTable` (the chips, scope, sort, rows, rings, held line; one part, three homes) and the person's page
(AthleteSheet and CastSheet restructured: form first, the pick's foot, Back to the pick).

**Phase 3. The homes.** The league's Players tab (LEAGUE_TABS, routes, the tab bar; search and positions as the Cast tab's sport list
has them). The Cast tab's Faces · Stats switch (remembering the last used), the makeup strip, pairs on a plate; the old numbers table
retired.

**Phase 4. Every pick.** Make a game's Your pick and its whose-number list; the "Most X" StatPicker (the shared table, its sorting
kept); the sports draft list; the show's survival plates, questions naming a castaway, the lineup and the draft wall; waivers' "Ranked
by" aligned to the same part.

**Phase 5. The checks.** The mock walk's paths (`scripts/dev-test/walks/stats-pick.js`) become walkthrough.js scenarios on the app;
round 15's stats-* scenarios turn as expected; [UI-REVIEW-MAP.md](UI-REVIEW-MAP.md) gets the table and the pick's switch; every
screen at 390 with real data, 30 episodes, a long name.

**Later, not in this plan:** the Team chip (two teams side by side), a game's box score on its sheet (the walk found none), a hub-wide
leaders page beyond By the numbers.

## Open questions for the user

1. **The league's new tab: "Players" or "Stats"?** Recommended: Players (Sleeper and Yahoo say it; the show's people tab is its twin).
2. **A show's face plates at a pick: the plate picks, and Stats is where you look?** Or a small "i" on each plate that opens the person.
   Recommended: the plate picks (big targets, as today); the Stats side's faces open people.
3. **The Cast tab opens on Faces or Stats?** Recommended: Faces, remembering which you used last.
4. **"A row picks" (your 2026-11-29 decision):** built as a ring on the row, with the name opening the person, so a tap to learn never
   picks. Is that what you meant?
