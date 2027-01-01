# The design round's decision log

## 2026-11-14 · Phase 0's census renders today's app on the zt_nd couch, the Atlas's recorded couch and the bench's sports situations
- Decided by: Claude (default)
- Why: real renders at 390 of every surface in the situations the brief names, with fixtures that clean up after themselves
  (`scripts/dev-test/census-app.js`); the Atlas adds the recorded couch's art and its derived states; the bench adds a sports show,
  since no sports season lives in the local database.
- Rejected: a production backup copy (real people's data, and no gain for structure); hand-built mock states (the brief's rule).
- Rests on: docs/APP-REVIEW-DESIGN-BRIEF.md "Data, assets and reuse"; docs/DESIGN-PROCESS.md "The screenshot story".

## 2026-11-14 · The story flavor is grey-box only in Phase 0
- Decided by: Claude (default)
- Why: no story-show world exists in the bench and no story show in the local database; the guide fixture's talk show and series
  render, but with no game and no moments, so they show watching only.
- Rejected: inventing a story show's moments for the frames.
- Rests on: docs/DESIGN-ROUND-PACKET.md, "What the bench needs for the frame".

## 2026-11-14 · The "Castaways" tab on the guide fixture's talk show is a fixture artifact
- Decided by: Claude (from source)
- Why: the fixture inserts shows without terms; a talk show added through Add a show gets "Cast member" and the tab "Cast"
  (`termsOf` in src/lib/server/add-show.ts).
- Rejected: listing it as a product slip.
- Rests on: scripts/dev-test/guide-fixture.js line 37; src/lib/game/show-words.ts.

## 2026-11-15 · The zt fixtures can wear show art, opt-in; the census wears it by default
- Decided by: the user ("start now", on the recommendation to load fixture art first)
- Why: art-less fixtures made every frame plainer than production, which skews the identity question and every "soul" judgement.
- How: `scripts/dev-test/fixture-art.js` borrows the local database's real Survivor and Traitors art (show and season posters) and
  points the guide's talk show, series and same-night show at the project's generated atmospheres; the Drop Show stays bare as the
  no-art case. `--art` on new-, hub- and guide-fixture; census-app.js uses it unless `--no-art`.
- Rejected: on by default for every fixture (checks that assert on today's art-less pages would move); generating new art (the
  existing generated set covers the kinds).
- Rests on: docs/VISUAL-ASSETS.md; the shows table's existing art URLs.

## 2026-11-15 · A real NFL season, recorded once from ESPN, stands in for sports at real size
- Decided by: the user ("start now", after the recommendation and its one network step were named)
- Why: the bench's sports worlds had 49 generated athletes with letter tiles; the design round's sports check needs hundreds of
  real-looking athletes with positions, teams, headshots and real lines.
- How: `scripts/dev-test/espn-snapshot.js record` (about 190 calls, sequential, the app's own User-Agent) into
  `.ui-atlas/fixtures/espn/` (ignored: real names and headshot URLs stay off the public repo), in fake-espn.js's input shape;
  `check` reads it back through the app's own ESPN client. `tools/gameplay-bench/explorer/sports-roster.cjs` deals a pool by the
  bench's real-size shares. Wiring it into runtime-sports.cjs waits for the parallel bench session's commit (its files are in flight).
- Rejected: generated names at real size alone (the parallel session's `pool: 'real'` covers scale; real names, teams and headshots
  test what generated ones can't: long names, real photos, real position spreads).
- Rests on: docs/DESIGN-ROUND-PACKET.md "What the bench needs for the frame"; src/lib/server/sports/espn.ts.

## 2026-11-14 · Phase 0's check is the lay-of-the-land and busy tests on the census and the grey boxes
- Decided by: Claude (default)
- Why: PFD evaluate and Impeccable critique judge a built page; Phase 0 builds no page, only grey boxes of structure.
- Rejected: running both on grey boxes (they'd judge craft that isn't there yet).
- Rests on: docs/DESIGN-PROCESS.md step 4.

## 2026-11-14 · Phase 0's nine decisions, as recommended, with conditions
- Decided by: the user (taking Claude's recommendations, given in the session that wrote the packet)
- 1 Identity: keep "Lower Third" and reopen its density.
- 2 Quick moves: one strip in the same place on every show tab, opening Your moves; the dock and Tonight's carousel go. The strip says "All set for Ep N" when nothing is due: this supersedes the dock rule of 2026-10-31 ("never all set"), as the brief of 2026-11-11 asks.
- 3 Progress: one control per show replaces the header chip and every spoiler banner. It keeps a quiet "spoiler-safe through Ep N" inside it, and keeps a person's watched progress apart from each game's reveal (the brief).
- 4 Games tab: one row per game with a mini leaderboard, and each game's last picks (what everyone picked) one tap open, so the reason the tab was kept on 2026-11-08 (leaderboards and last picks) survives.
- 5 Game page: lead with this week (who you play, or your place and gap); the title moves into the bar; the setting chips go, and the rules they named stay findable in How it works.
- 6 Players / Cast: a different form per flavor (faces, a searchable list, characters), tied together by one person sheet.
- 7 TV guide: its own place, opened from an "On TV" row near the top of the hub that is really animated and noticeable (the brief: a tiny or static entry isn't enough).
- 8 Yellow fill only for what's due for you, one per view; the thin yellow chyron line stays as identity (line, not fill).
- 9 One person sheet, opening at the context you came from.

## 2026-11-14 · Two more shared parts: a reaction (GIF) and a chart
- Decided by: the user (taking Claude's recommendation)
- Why: GIF reactions are the user's model of easy, fun social and appear on Tonight, Episodes, Chat, the reveal and watch along; "fun data visuals for nerds" had no part, so each page would invent its own graph. The chart part is a grammar (axes, colours, labels, motion), not one chart type.

## 2026-11-14 · The owed decisions
- Decided by: the user (taking Claude's recommendations)
- Lineup component (data round 3): A (the expandable ledger) on the surface, B (two lineups on one shared points scale, the why of a week) one tap in; C (the matrix and trend) deeper, on the season view.
- Side bets: posting and settling are part of the game page round (on by default in Weekly Lineup; today you can guess but not post or settle).
- Rule questions (behaviour, not design; recorded in BACKLOG as decided, built by a rule-fixes session beside the rounds): B81 fixed; B54 counts; B58 a minimum time to claim; B62 counts from the stage's start; DN 32 a window turned off can reopen; B82 no playoffs on a stage that ends at a phase; B83 waits for the week's time when the window has swaps; B84 the overall by places (until then the page says points).
- BACKLOG 85 and 86 are fixes folded into the rounds that redesign Tonight, and Episodes and the reveal.
- The test behind the rule answers: what a player would call fair without reading the rules.

## 2026-11-15 · Census frames wait for Archivo; the "missing condensed font at 390" was one capture run, not a bug
- Decided by: Claude (from a re-run)
- Why: the census's 22:49–22:50 batch (bench-show-*) caught the dev server mid-recompile and shot the fallback face at every size;
  the 22:38 and 23:31 batches and the bench's own check are condensed, a probe at 390 through an Atlas frame and on :3000 loads
  Archivo at 62% stretch, and the same capture re-run renders condensed. census-app.js now waits for the face and fails without it.
- Rejected: changing the font loading (nothing in the app or the bench drops it).
- Rests on: scripts/dev-test/census-app.js capture(); .ui-atlas/stories/phase0/census/ timestamps.

## 2026-11-15 · Step 2's page spec: This week leads, the season grid stays, a matchup sheet is the grid's door
- Decided by: Claude (default, inside decisions 3, 5 and the lineup component)
- Why: R4's prediction for head to head is "who I play and my lineup"; the grid is the user's liked season view and already holds
  the record; a square's natural question is "what happened that week", which is the matchup, not the person.
- Rejected: a separate standings table beside the grid (the same fact twice); keeping the You section's full week-by-week body on
  the page (it's the person sheet, one tap away).
- Rests on: docs/design-round/step2-game-page-spec.md; phase0-first-views.md R1–R5.

## 2026-11-15 · An opponent's lineup and others' side-bet calls show at the lock
- Decided by: Claude (default; asked in the spec's open questions for calls)
- Why: the game already says "Nobody sees it before then" of a lineup; a call is the same kind of secret until the episode starts.
- Rejected: showing calls as they're made (copying is easy and the bet loses its point).
- Rests on: the lineup's own words on today's page ("Yours to change until it airs. Nobody sees it before then.").

## 2026-11-15 · Impeccable's critique questions go into the screenshot story, not a stop before fixing
- Decided by: Claude (from the user's process)
- Why: DESIGN-PROCESS.md runs the check once, fixes once, then the story and a pause; the critique's own "ask before acting" would
  add a second stop inside the round.
- Rejected: asking the critique's questions mid-round.
- Rests on: docs/DESIGN-PROCESS.md, "Bounded: no loops" and "What wins when they disagree" (the user's process beats a skill).

## 2026-11-15 · The game page's first build: decisions inside the round
- Decided by: Claude (defaults; each listed in the story's open items where the user may disagree)
- The move's plate appears only while it's due; a set lineup is one plain "Change your lineup" line; the lock is said once.
- A lineup that locks when its episode airs says "Locks when it airs" (the week's label carries the time).
- Own pace: the card offers "I've watched Ep N · Reveal" for the game itself (the own-pace plate's catch-up reveal); otherwise the
  show's one reveal on Tonight (B66: the reveal can't open over a game's page yet, so the page pushes Tonight's).
- Head to head never shows OUT: missing the playoffs is said in words, seeds and the champion sit under the record.
- The odd one out's opponent reads "The middle score", not "The median".
- The season grid's names are first names (long names cut there before).
- The opponent's lineup and others' side-bet calls show at the lock; the commissioner's bets to settle come first in the sheet.
- Rejected: a separate standings table (the grid already ranks with the record); a VS graphic (2026-11-12's direction: data, not
  theatre).
- Rests on: docs/design-round/step2-game-page-spec.md; step2-game-page-first-view.md (R1, R4).

## 2026-11-15 · Side bets' post and grade routes answer { ok } when asked quietly
- Decided by: Claude (a fix found building the round)
- Why: both answered with the league's whole state even under ?quiet, which carries results the poster may not have revealed (the
  new app's writes ask quietly for exactly this reason, data.ts send()).
- Rejected: leaving them (a spoiler in the network response).
- Rests on: src/lib/server/api-route.ts stateResponse; the bets and predictions routes.

## 2026-11-15 · Step 2b: the structural lens on the game page's drill tree
- Decided by: the user ("go", after asking for the bench, the league's other games and weekly graphs at every level, and that
  rounds never be only a repaint); the verdicts per level by Claude, in docs/design-round/step2b-drill-tree.md
- Why: step 2 kept everything under the matchup sheet as it was without asking whether that was enough.
- What: the league's other games on the page; a matchup's both full teams (theirs unsplit before the lock, since a split gives the
  lineup away); bench cost named as the swap, shows only (a sport's slots would make a plain top-N wrong); a person's season as
  one table (data round 3's C); a cast member's points each episode by what scored; an athlete's main stats game by game; an
  episode's games once.
- Rejected: "left on the bench" as the sum of the bench's positive scores (it overstated the cost: Di's +4 was 0.5); a second
  list of the same results on an episode's sheet.
- Rests on: docs/DESIGN-PROCESS.md "Not a repaint"; the 2b check (Impeccable 26/40, PFD 56) and its one batch.

## 2026-11-15 · Ship in clusters, review page by page (recommended, awaiting the user)
- Decided by: Claude (recommendation, asked by the user; not yet answered)
- Why: the pages share parts, so approving one alone means re-deciding them in context, and a half-new app shows two forms of one
  fact a tap apart. Cluster 1 = the game page, Tonight's game section and strip, the Games tab rows; cluster 2 = Episodes, the
  reveal, Players / Cast; cluster 3 = the rest. A ripple check each round; an optional per-account preview switch.
- Rejected: pushing each page when it's approved; drafting many pages before any review.

## 2026-11-15 · Step 2c: one stat table, three lenses; matchups read across
- Decided by: the user (asked for side by side, QB against QB, and game-scoped scoring tables, then "yes run 2c now"); the
  pairing rules and encoding by Claude, in docs/design-round/step2c-compare-and-scoring.md
- Why: a matchup is read slot against slot in every fantasy app; a game's points belong inside the game, never on the show's
  tabs (Phase 0's decision 6).
- What: a sport pairs by position, the leftovers as Flex; a show pairs by rank only once scored ("Best", "2nd best"), two lists
  before; a pair opens the compare; the game's scoring table under Your team; yours and theirs in one pair of colours, a
  negative as a short outline.
- Rejected: pairing a show by slot (its slots are interchangeable, so the pairs would be invented); pairing a locked show by
  season points (a ranking nobody played); person colours on the compare (a third meaning for the same colour).
- Rests on: the 2c check (Impeccable 24/40, PFD 64) and its one batch.

## 2026-11-15 · Designs are judged on real people too: a real dress for the bench, and a real game
- Decided by: the user ("so I can see what a real game would look like"; "We could do the Patriots Lions game going on now");
  how, by Claude
- Why: generated names and letter faces hid real problems (athletes read by first name, a defense by the first word of its
  name, long real names cut off).
- What: `?dress=real` swaps a world's people for a real season's (Survivor 51's castaways and art from the local database; NFL
  athletes and headshots from the ESPN recording), keeping the bench's events; two real-game situations score one NFL game by its
  real box score, read by the app's own storedGame.
- Rejected: starting a real game in the app on Patriots vs Lions (the app refuses a game already under way, "picks closed at
  the start", and has no test clock); a live, in-progress view (no screen shows one: the live poller isn't on a page, and the
  bench lists a week in progress as a gap); Survivor 51's real results in the dressed worlds (the situations need their own
  states: a champion, a tie, someone behind).
- Rests on: docs/GAME-PAGE-SITUATIONS.md "On real people"; the story's "On a real game".

## 2026-11-15 · A game live is asked by the app, not the phone
- Decided by: the user ("make sure it's polled by the app, not the client, that way we can control polling as to not get rate
  limited"); the route's shape by Claude, the plan's own fallback
- Why: one place decides how often ESPN is asked, whatever the number watching, and ESPN sees our server only.
- What: `/api/sports/live/{site|core|web}/<ESPN's path>` (live-proxy.ts): live addresses only, a summary cut to what's read, 15 s
  at the edge, at most one ask per address every 10 s per instance, the last answer while ESPN fails; the pollers ask it by default.
- Rejected: a server process polling every live game (Vercel runs no always-on process, and its cron is daily on Hobby); keeping
  the answers in Neon (a write every few seconds a game: the transfer the chat polls once used up); phones asking ESPN (the
  user's call).
- Cost: Vercel's transfer, ~20 MB a phone an NFL game (HOSTING.md, Live games).
- Not yet: a screen showing a game live. It's a new display (a scorebug, the matchup with points moving, the plays that moved
  someone), for the design round; Patriots vs Lions was recorded live through the route to design it on.

## 2026-11-15 · The user's intent for every round, written down before a new session takes over
- Decided by: the user (asked that their intentions be recorded)
- What: data compared side by side; the whole game visible (benches, the league's other matchups); drill-downs with weekly
  graphs at every level; a game's scoring only inside the game; designs judged on a real game.
- Rests on: docs/DESIGN-PROCESS.md "What every round carries", quoting the user.

## 2026-11-15 · The game page as built through step 2c is approved; next, ready it to merge
- Decided by: the user ("We kept progressing and getting better so the latest drafts are best")
- What: steps 2, 2b and 2c as built (story version 4), with the real-game findings to fix. Next is a readiness step, not more design:
  fix Designs needed 42's ship blockers, sweep every game type on the new page (it draws every game, not only head to head), bring
  in master, the full checks once, then ask before the push.
- Recommended by Claude, not yet answered: ship the game page on its own (not waiting for Tonight's round), on a Monday or
  Tuesday, never an S51 Wednesday night.

## 2026-11-15 · Ready to merge: the ship blockers fixed inside the approved design
- Decided by: Claude (defaults inside the approved page; the user asked for these fixes and "no new design")
- Names: a cast member's or athlete's name where room is short goes through one rule (`castName`, src/new/show/moves.ts): a
  show's cast by first name; an athlete (a face with a sport's position) by surname, as fantasy reads a matchup ("Love vs
  Maye", "St. Brown", "Harrison Jr."); a team's defense by its nickname ("Patriots D/ST": its name is the team's, so the first
  word read "New" or "Green"); an initial only where two in the game would read the same ("S. Brown", "Mike P."). An athlete's
  own sheet is titled with their whole name. The couch's people stay first names.
- A one-game game (a team's next game: a span of one week) leads with its game: before it, no records ("0–0" says nothing);
  after it, the card is the result (both sides, the score, "Bo won by 1.7", "G 1 · Final"), never "Season over", a place, a
  bye or a line repeating the result; a game of two drops its season grid of one column, and the matchup sheet its records.
- A finished head to head with no champion (no playoffs) reads as your place, not as a matchup against "A bye".
- "Last week's stands in" only when one does: the view's `carried` now means a lineup actually carries in (a first week, or a
  lineup whose every starter has gone, carries none), and the lineup sheet's notes follow it.
- Both week-by-week tables (the game's scoring table and a person's season) open on their latest weeks with the leftmost one
  whole beside the pinned names, and the last whole before the pinned total.
- Found by the sweep and fixed the same way (Impeccable `clarify` for the words): How it plays leads with the game's line ("All
  season · Draft 3, start 2 · Only 2 moments count"), which the title card carried and the page had lost, so a game where only
  some moments count never said so; the card's standing line counts in the game's own measure ("3rd of 3 · 0 weeks won", lines,
  calls right), not always points; a staged game shows you in the stage being played again (the page had dropped the You
  section for every staged game); a compare chart's values go to its table when two side by side would collide.
- "Long names running over numbers" was the overlap report, not the page: a truncated name's text box runs on past its ellipsis
  unseen. The report (scripts/dev-test/overlaps.js, shared by the story's capture and check-game-page.js) now cuts each word to
  what clips it, its own box included, and counts a pinned bar or column as a layer of its own.
- Rejected: changing `ActiveRosterLogic.lineupIsCarried` (the engine's "not set for this episode", which other callers read);
  surnames for a show's cast (a show's people are known by first name); hiding a one-game game's grid when more than two play
  (it's their standings then).
- Rests on: Designs needed 42; the 2c story's open items; tests/game-week.test.js.

## 2026-11-15 · Side bets: the AI settles them, the commissioner can challenge; faces lose gold and teal
- Decided by: the user (after Claude's first recommendation, keeping bets out of matchups, rested on "a player settles them";
  the user pointed out the AI answers them, and the code showed it answers but only suggests)
- Side bets (BACKLOG 87): they count in a head-to-head week; the AI settles each with the episode's final results (the research
  already answers every open bet); the commissioner can challenge a call and change it, their answer wins, and the page says it
  was changed and by whom. A bet the research couldn't answer stays open for the commissioner and counts for nothing until
  settled (Claude's default). A week is final once its final results are in.
- Faces: gold and teal leave the default people palette, so gold only ever means due for you and teal a win; a person who has
  either gets the nearest hue left.
- Rejected: keeping bets out of matchups (bets lose their bite in head to head, and the reason, a player settling, mostly
  doesn't hold with the AI answering); a week waiting on a person to settle (the couch's habits leave weeks open); counting
  bets as now and flagging a flipped week.
- Rests on: bets/[betId]/suggested-answer/route.ts; db/episode-research.js openBetsFor; the fairness test the rule answers use.

## 2026-11-15 · Gold and teal out of the people palette: built
- Decided by: the user (the decision above); the slots by Claude
- What: the palette a face can be chosen from is six (Orchid, Ember, Lake, Rose, Sage, Bone; src/lib/people.ts). Someone who
  chose teal wears Lake and gold Ember, the nearest hues left, mapped when read (no migration: the stored hex stays, and the
  settings sheet shows the replacement as chosen). A face nobody chose keeps its slot by id, so only the teal and gold slots
  move: teal's to Sage, gold's to Ember.
- Rejected: teal's default slot to Lake, its nearest hue (Lake already has a slot; twice would leave four colours among faces
  nobody chose, and more of a couch sharing one); Bone as a default (it reads as the You fill); re-hashing every id over the six
  left (everyone's face would change).
- Not touched: the classic engine's player and tribe colours (state-logic.js PALETTE), which the new design's faces don't read.
- Rests on: tests/people.test.js; DESIGN.md "People colours".

## 2026-11-15 · Step 3's page spec: the progress control holds the reveal, the strip holds the moves
- Decided by: Claude (default, inside Phase 0's decisions 2 and 3)
- Why: decision 2's strip opens Your moves and decision 3's control is where you are; a reveal is a change to where you are, so it
  belongs to the control, and the strip then says the same kind of thing on every tab. The yellow follows the existing rule: the
  reveal is yellow only while nothing is due.
- Rejected: the strip carrying the reveal too (on Tonight it would say the reveal twice in one view, beside the control); a
  separate Up next plate (a fourth place for progress, Phase 0's R3 failure).
- Rests on: docs/design-round/step3-tonight-spec.md; phase0-first-views.md (Tonight, R3).

## 2026-11-15 · Couch pace on Tonight: data round 3's shared episode axis (A), compact
- Decided by: Claude (default: no choice was recorded for the pace component)
- Why: the brief asks for "the viewer, other viewers, latest released episode and current/next airing on a common scale"; A is that
  scale, and compact it fits the show bar where the numbered faces sit today.
- Rejected: B, the viewing matrix (a row a person: too tall for the bar; it suits the where sheet); C, the release timeline (a
  calendar scale reads poorly for a weekly show at 390).
- Rests on: docs/show-soul-review/tonight-data-round3-2026-11-12.md; APP-REVIEW-DESIGN-BRIEF.md "Component direction".

## 2026-11-15 · The Update episode popup's redesign waits; Tonight opens today's Where you are sheet
- Decided by: Claude (default, scope)
- Why: no popup option from data round 3 was chosen, and the popup is shared with the hub and Episodes; Tonight only needs a door to it.
- Rejected: building option A (the episode ledger) inside this round without the user's choice.
- Rests on: docs/show-soul-review/tonight-data-round3-2026-11-12.md.

## 2026-11-15 · Side bets settled by the AI: built
- Decided by: the user (the decision above); the defaults below by Claude, words through Impeccable's `clarify`
- The AI settles a bet only when it's sure: an answer of high or medium confidence, and every call on the bet among the guesses
  the research was shown. Otherwise its answer is kept and shown to whoever runs the game, already chosen in the Settle box ("The
  AI's answer: Yes, but it wasn't sure enough to settle it." and its reason); to a player, "Waiting on whoever runs the game: the
  AI wasn't sure".
- The challenge is the marks themselves: whoever runs the game taps one to change it ("Wrong? Tap a mark to change it."). The page
  says "Settled by the AI: Yes. <its one-line reason>", "Changed by Ann. The AI said Quinn." (you, when it was you), or "Settled by
  Ann" where the AI didn't. Changed back to the AI's marks, it reads as the AI's again.
- Once a person has marked a bet, the AI never settles it again; a later, surer answer can still settle one it left open.
- On early results a bet reads "Settled with the final results": the week isn't final until then, as results aren't.
- Rejected: settling low-confidence answers (the research's own "pieced together, or judged from a name alone"); a push per
  settled bet (the final results' push is the moment); a Recent changes line per AI settle (the commissioner's marks have none).
- Rests on: tests/bet-settle.test.js; scripts/dev-test/check-bet-settle.js; the situations show-bets-settled and show-bets-waiting.

## 2026-11-15 · Step 3's check: one batch, and the own-pace plate goes to the user
- Decided by: Claude (the process: one check, one batch, one confirming look)
- What: the batch in docs/design-round/step3-tonight-check.md, "The one batch". The own-pace plate taking the reveal two behind
  (PFD's finding 2, the critique's first issue) is not fixed: the spec kept the plate this round, so folding it into the control is
  a choice for the user, not another pass.
- Rejected: changing the clock's countdown inside the last day (the app's rule everywhere); snapping every size to DESIGN.md's ramp
  (app-wide drift, a DESIGN.md decision).
- Rests on: docs/design-round/step3-tonight-check.md.

## 2026-11-15 · The behind question: three looks mocked, B recommended (awaiting the user)
- Decided by: Claude (recommendation; the user asked for mocks because they don't want it to crowd the screen)
- Why: someone behind has either watched and not told the app (Joanna, the user's real case) or is catching up; the app can't tell, so it asks once with both answers one tap. B (the question is the control's line, Yes and Not yet beside it) adds nothing and takes 60 px away; A keeps today's height; C (a chip opening a sheet) costs Joanna a tap and a list.
- Rejected: inferring the answer (a wrong guess spoils or scolds); signals only order the answers.
- Rests on: the story https://claude.ai/artifact/2fSx1kXCBdjnTopGoXkwn2; src/new/show/behind-ask.tsx (TEMP-UI, ?ask=a|b|c).
- Also fixed: the reveal holds the yellow when every due move waits on it (watchAction primary), the step 3 story's first open bug.

## 2026-11-15 · Tonight's four choices and the behind question, decided
- Decided by: the user ("I like your recommendation with B. Let's pick yours then continue"), taking Claude's recommendations
- The behind question: B, built (behind-ask.tsx, progress.tsx; the switch and looks A and C removed). Not yet is kept on the
  device for now; it belongs with your mark on the server (a second phone asks again).
- The own-pace plate: folded into the control. Not built yet: its reveal is a game's own catch-up reveal (couches.catchUp),
  not the show's, so folding it changes the own-pace flow; the next session's first job.
- B3, "You're all set": the strip's lasting quiet "All set for Ep N", plus a one-off settle moment when the last due move is
  saved (strip.tsx, new.css .nd-settle). Built.
- The strip on the other tabs scrolls away with the content (as built).
- Data round 3: the shared episode axis A (as built) for the couch's pace; the episode ledger A as the "where are you up to"
  sheet, built in step 4 (it's shared with Episodes).
- Also: a sports game named by its type key reads by the type's name (GAME_NAMES: "Weekly Lineup", not "ACTIVE-ROSTER").
- Rests on: https://claude.ai/artifact/2fSx1kXCBdjnTopGoXkwn2; scripts/dev-test/check-strip-settle.js (all pass).

## 2026-11-15 · The own-pace plate folded into the control; Not yet on the server; Alex's strip timing found and fixed
- Decided by: the user (fold, and Not yet on the server: "Tonight's four choices", above); how, by Claude through Impeccable alone
  (a small change inside the approved step 3 spec, DESIGN-PROCESS.md "When not to use them")
- The fold: a game at its own pace on an aired episode (pace-plate.tsx `catchingUpIn`) has its move in the strip ("Set your
  lineup · Ep 4 · Before you reveal it", yellow; then "All set for Ep 4 · Change it until you reveal") and its reveal in the
  progress control ("Reveal Ep 4", with the gap small under it past one ahead: "2 ahead of Bo"; yellow once the move is in and
  nothing else is due). Revealing without the move asks once in a sheet (Set your lineup first / Reveal anyway). Several games on
  one episode reveal together (one catch-up call each) and the result sheet lists each. The plate's "Bo is on Ep 3" line is gone:
  the ruler says it. Plates stay for what isn't the weekly loop: drafting together, picking your team, a waiver moment (its "Go on
  anyway" is now the control's reveal), how you finished. Caught up on a season still airing, the result sheet says so ("Ep 6 is
  next, as it airs") instead of "See how you finished", a wrong fact the fold made common.
- Not yet: `show_follows.not_yet` (Live's column, the same meaning), returned as `you.notYet`; saying it alone never follows a
  show. A second phone doesn't ask again (check-strip-settle.js).
- Alex's strip: not a server timing. A league read does what's come due (league-read.ts readyLeague: the waiver week opening), and
  the home read the strip uses runs beside the games read, so a first visit missed the replacement until the home's next read.
  Fixed: once a visit, a games read landing after the home's reads the home again (show-space.tsx). Episodes' read wasn't special.
- The bench gained the catch-up route (runtime-session.cjs: the engine's reveal of the viewer's next episode) and two
  situations, `show-behind-unset` and `show-pace-ahead`.
- Rejected: the steps bar (Pick · Watch · Reveal) on the art (a fourth line on the show bar; the strip and the control already
  are the steps); asking "Seen Ep 4 and 5?" at your own pace (behind is the point there).

## 2026-11-15 · Step 4, Episodes and the reveal: built, waiting on the user's review
- Decided by: Claude, through the three skills in order (Intent's spec, PFD's first view, Impeccable's shape and build), one check
  (PFD evaluate 77; Impeccable critique 25/36 and the detector), one batch, one confirming look
- What: the compact progress control on every tab but Tonight (it replaced the spoiler line and the bar's chip); Episodes as one
  list (next episode as its top row with the couch's readiness, then Waiting for you, Out, not seen, Seen, still to air; no reveal
  plate, no Reveal on a row); an episode's page led by who left, its top scorers under their game, Replay at the foot; Where you
  are as data round 3's episode ledger A; the reveal opening on the show's art ("Last time on", every game named first), a beat
  per game, a lineup as signed bars, the couch's GIFs a beat only with GIFs, one primary at the end; a game at your own pace's
  reveal full screen (PaceRevealScreen) instead of a sheet.
- One departure from the spec, Impeccable's: the waiting episodes stay a row each (each carries the couch's faces at its own
  mark), the reveal still said once.
- A disagreement settled by the rules: PFD (how much at once) took the couch's names off the rows; Impeccable's review asked for
  a verb line ("Alex and Riley are on 5"). PFD's built; the other is a named choice in the story.
- Rejected: a sticky compact line (a fifth of the screen at every scroll); folding the waiting rows into one (loses whose faces
  are where); a server change for the predictions beat's questions, the own-pace table and a head-to-head opponent's lineup
  (listed open).
- Rests on: docs/design-round/step4-episodes-spec.md, -first-view.md, -shape.md, -check.md; the story
  https://claude.ai/artifact/2mg9HG2CVittvFQjNgLE3Y (frames in .ui-atlas/stories/step4-episodes/).

## 2026-11-15 · Step 4's two choices, decided
- Decided by: the user ("I'll take your recommendations"), taking Claude's recommendations
- Names on the episode rows' faces: off, as built (PFD's call): the faces, and "You're here" on yours; names in the faces' label
  and Where everyone is. Rejected: the verb line ("Alex and Riley are on 5").
- Where you are's eight controls on a show you watch: unchanged this round; it goes to the separate track (settings and
  following), where Keep me live and I'm up to date are reconsidered.
- Rests on: the story https://claude.ai/artifact/2mg9HG2CVittvFQjNgLE3Y, "Open".

## 2026-11-15 · Step 5, Players / Cast: built, waiting on the user's review
- Decided by: Claude, through the three skills in order (Intent's spec, PFD's first view, Impeccable's shape and build), one check
  (PFD evaluate 78; Impeccable critique 26/40, a reviewer that saw neither PFD's findings nor the session's reasoning, in one
  context, and the detector), one batch, one confirming look
- What: the cast tab is the show's own facts (Phase 0 decision 6): a face wall first (four to a row, by tribe, names only, who's
  out at the foot in boot order); The numbers under it, one table with every stat a column (counts, fullest first, a tap sorts),
  the range folded to a line; Counted by switches the table to a game you play (step 2c's game table in place, named at its head);
  one person sheet (Phase 0 decision 9) with their weekly graph (counts stacked by kind, one colour per stat for the season), their
  numbers ranked, In your games (each opens their sheet in that game), their story without points, Compare with...; a sport is a
  list (search and positions first, rows by team, 40 at a time) with the athlete's sheet.
- The user, during the check: positions and roles ("NFL WR, QB; Survivor tribes; Below Deck interior, chief stew, second stew"):
  season_cast.role rides on the stats read as `position` and shows under each name on the wall, the table and the sheet; the
  department is the group. crew-fixture.js shows it; no TV cast records a crew role yet (BACKLOG 89).
- Rejected: Faces / Rank / By episode as three modes (one page: faces, then the table); a points heatmap on the show's tab (By
  episode is the game lens's weeks and the person's chart); "Your team" tags on faces (a team is a game's; a named choice in the
  story); per-person chart colours (a key learned on one face broke on the next).
- Also fixed: the game page's cast sheet drew another game's points as its chart (Outlast "6 pts" over Weekly Lineup's "+7.5");
  it draws the chart only where the stats' points are that game's. Its story and tribe tag wait for the game page's ripple.
- Rests on: docs/design-round/step5-cast-spec.md, -first-view.md, -shape.md, -check.md; the story
  https://claude.ai/artifact/Jg8uWeG44uL5eTNCv7e5Y7 (frames in .ui-atlas/stories/step5-cast/).

## 2026-11-15 · Step 6, the Games tab and the draft room: built, waiting on the user's review
- Decided by: Claude, through the three skills in order (Intent's spec, PFD's first view, Impeccable's shape and build), one check
  (PFD evaluate 79; Impeccable critique 27/40, a reviewer that saw neither PFD's findings nor the session's reasoning, and the
  detector), one batch, one confirming look
- What: the Games tab as one row per game, the due one first (Phase 0 decision 4): the name opening the game's page, your place as
  the row's one big number in the game's own unit with the gap or this week's opponent, its move as a quiet line (a dot when due;
  the strip keeps the yellow fill), a mini leaderboard (five or fewer, else the top three and you), Last picks folded; a game
  mid-draft as the draft's line and your slots, never a ranking of pick counts. The draft room: one clock (who's up, picks until
  yours, the last pick in a line), your team's slots with a line kept for cast properties' "Needs", Available as step 5's wall
  four to a row (a sport's searchable list, the pool best first), Picks (a draft board: a column per person, a row per round) in
  place of the ticker, the order strip and Teams, the queue; a tap queues when it isn't your pick. The strip says "Your pick now"
  for a draft turn.
- Rejected: the pill row (it repeated each place); each game's full table on the tab (the game page's); Rules per game (the game
  page's How it works); the As-of plate (the control says it once); a yellow on the row's move beside the strip's (one per view).
- Rests on: docs/design-round/step6-games-spec.md, -first-view.md, -shape.md, -check.md; the story
  https://claude.ai/artifact/4wj5fu4EvWmGBbLBotYx5i (frames in
  .ui-atlas/stories/step6-games/; scripts/dev-test/story-draft.js and draft-fixture.js --live --sport, new).

## 2026-11-15 · A tap in the draft opens their sheet; an athlete's shows past seasons
- Decided by: the user ("Tapping a castaway in the draft... I say it should. Sports it's important to get historical stats")
- What: a tap on a castaway or athlete in the draft room opens their sheet (step 5's person sheet; the athlete's sheet), Draft and
  Queue at its foot; when you're up it also selects them for the confirm bar. An athlete's sheet adds their last three seasons from
  ESPN, on demand, cached a day (sports/history.ts).
- Rejected: a long press for the sheet (the spec's first idea: hidden, and the user asked for a tap); tap-to-select with the sheet
  a second step (the sheet is where the sweat decides, and it carries Draft, so the casual path stays two taps).
- Rests on: docs/design-round/step6-games-check.md, "After the user's review"; the story https://claude.ai/artifact/4wj5fu4EvWmGBbLBotYx5i
  version 2.

## 2026-11-15 · Step 6's two choices, decided
- Decided by: the user ("I agree with both recs"), taking Claude's recommendations
- Row order on the Games tab: what's due first, as built (the strip points at the move, and the row it lands on is the first).
  Rejected: a fixed order as the games started.
- Last picks: folded under each leaderboard, as built (one tap, in place, every row at once). Rejected: always shown.
- Rests on: the story https://claude.ai/artifact/4wj5fu4EvWmGBbLBotYx5i, "Open".

## 2026-11-15 · Step 7, the hub and the TV guide: built, waiting on the user's review
- Decided by: Claude, through the three skills in order (Intent's spec, PFD's first view, Impeccable's shape and build), one check
  (PFD evaluate 76; Impeccable critique 27/40, a reviewer that saw neither PFD's findings nor the session's reasoning, and the
  detector), one batch, one confirming look
- What: the hub's first view is the next thing (one plate on the show's art: the time once, the move, the reveal or All set on
  a caption plate, the move opening its editor in one tap through `?moves=` or its own page; other moves one line under it), On TV
  (Phase 0 decision 7: a channel bug and a crawl of this week's cards, drifting once the plate has landed, going round, held under a
  finger; on a game day the couch's teams' games lead it), your people (each face's episode on the next thing's show), then your
  shows. The guide is its own page (`?page=guide&day=`): the switch, seven day cells, the day as a rundown with a time gutter and
  the Now line, Also on, At your own pace (the streaming rail, moved from the hub); Sports in the same cells.
- PFD settled the spec's open question: On TV under the plate (above, its motion would take the first look from the due move and
  push the art down).
- Rejected: the status line beside the plate (the move said twice); On now as its own row (its show is the crawl's card, its
  person a face's dot); the guide inline; who's set as a second row of faces (a count, "Couch: 0 of 4 picked"); "1 more" in the
  plate's title (the critique: it read as a count of castaways to pick); red for a due dot (red is live or out).
- Rests on: docs/design-round/step7-hub-spec.md, -first-view.md, -shape.md, -check.md, step7-hub-critique.md; the story
  https://claude.ai/artifact/HxS3nW2FiH2xoDtvHBAF8x (frames in .ui-atlas/stories/step7-hub/; scripts/dev-test/check-hub-next.js
  and story-hub-sports.js new, census-app.js's hub situations and overlap report).

## 2026-11-15 · The hub: Bands (leaning), with the user's notes built
- Decided by: the user ("I think I like bands"), with notes; how, by Claude through Impeccable
- What: Bands (hub/looks.tsx `look=bands`, still behind the switch) with: each face's episode number on the line under it; away
  (behind the latest aired and not on the app since it aired: the home read's `away`, a list of season ids, never a time) as a
  faded face with a dotted trail to the latest episode; the teams you follow among Your shows (their game on now, last and next);
  a game finished in the last 36 h keeps its score behind Show the score, with Watch as if live (reads "Started" until "I've
  watched it"; per phone for now); a rivalry (two couch teams meeting this week, followed by different people, no game on it) as
  the first band with Start a game on it. On the couch drops "revealed" lines and shows four with Show more. The guide gets a
  marquee (tonight's line-up crawling between chyron rules) and the day as a channel grid (rows per show, half hours across, the
  Now line).
- Open for the user: the recent-final rule change (a sport's results showed straight away unless hidden), recordings on the
  server, whether "away" as a hint is fine.
- Rests on: the story https://claude.ai/artifact/HxS3nW2FiH2xoDtvHBAF8x version 5.

## 2026-11-15 · Sports on the hub as a scoreboard, not bands
- Decided by: the user ("the game block is cluttered, I don't think the title needs players... could get cluttered and populated
  fast... a swipe navigation"); how, by Claude through Impeccable
- What: one swipeable row of game cards in Bands (`Scoreboard`/`ScoreCard`, hub/looks.tsx), a fixed height however many games,
  the next card peeking, a count at its head. A card is the matchup alone, the couch's faces on the side each follows, at most one
  action (Start a game on a rivalry; Show score or Watch as if live on a game just finished; I've watched it on a recording). Order:
  on now, just finished, a move of yours due, rivalries, each of your teams' next game. TV shows keep their bands.
- Rejected: a band per team and per rivalry (v5: tall, names said three times, grows with every team).
- Rests on: the story https://claude.ai/artifact/HxS3nW2FiH2xoDtvHBAF8x version 6.

## 2026-11-15 · Compact game cards, a game's plate on one line, team marks of our own
- Decided by: the user (the games pushed shows out of view; the plate's three lines; team colours; "use the city name abbreviated
  and have our icon square stylized with their colors" to keep clear of league logos); how, by Claude through Impeccable
- What: score cards about 100 px tall (a status line with the one action as a chip; a line per team: mark, name, followers,
  score); a sports game's plate (UpNext) as the matchup with both marks on one line at 26 px, the date once in the time line, the
  two teams' colours behind it with no art, no "Game 1" (hub/sports-day.ts shares the game lookup with the scoreboard); TeamMark
  everywhere is the league's short city code on the team's colour with the Lower Third's cut corner, never a logo.
- Rests on: the story https://claude.ai/artifact/HxS3nW2FiH2xoDtvHBAF8x version 7.

## 2026-11-15 · The guide is what moves; the hub's On TV row is still
- Decided by: the user ("I did not mean the widget on the hub to be animated, I meant the TV guide once we click into it"; "I do
  not like the yellow marquee"; "maybe we are overthinking this and it's good as is, but we just need animation and swiping
  between days"; the switch's order "my shows, competitions, sports, all TV")
- What: On TV on the hub is still (no crawl, no pulsing dot; its cards swipe by hand). This supersedes the part of Phase 0's
  decision 7 that asked for the hub's row to be animated: the row stays near the top and noticeable, the guide carries the motion.
  The marquee is removed. The guide's days are pages (SwipePager); the channel grid fits the screen (today from just before now, any
  other day its evening), shows aired tonight drop out; the day lands with an overshoot, its blocks settle in turn (nd-rise), the
  Now line draws down (new.css nd-now-draw); reduced motion stills all of it. The switch: My shows · Competitions · Sports · All TV.
- Rejected: a brainstorm's bigger directions (a guide channel with a preview window, a split-flap departures board, the evening as
  a sky), the user's call: the grid is right as it is.
- Rests on: the story https://claude.ai/artifact/HxS3nW2FiH2xoDtvHBAF8x version 9; scripts/dev-test/story-motion.js.

## 2026-11-15 · The guide is the rundown, a day a page; the hub's way in is a button
- Decided by: the user ("let's go back to this, but we can swipe on the page to go to the next day; At your own pace must display
  on the page; if there are too many entries we indicate there's more by a show being semi cut off and faded at the bottom";
  "Guide > is a bit too subtle"); how, by Claude through Impeccable
- What: each day is DayRundown in a SwipePager page; the day's list has a height of max(232 px, 100svh − 470 px) so At your own
  pace stays in the first view, scrolls inside, and fades out at its foot while there's more (a top fade once scrolled); today
  opens at the Now line; native link and image dragging off in the pages so a mouse drag turns the day. On the hub, On TV's bug says
  "Guide" on a white plate, and its row ends with The whole week. The channel grid, its drift and the marquee are removed.
- Rejected: the channel grid (a day with a morning and an evening show had no readable scale).
- Rests on: the story https://claude.ai/artifact/HxS3nW2FiH2xoDtvHBAF8x version 10.

## 2026-11-15 · The guide's rail stays put; only the page and the day bar move; Guide is an outlined button
- Decided by: the user ("keep At your own pace on the bottom; the only thing that animates a transition is the main section and
  the day bar"; the white "Guide" button "a little ugly, use Impeccable"); the button's look by Claude through Impeccable
- What: every day's page has the list's full height, so At your own pace holds its place (the same position across four days);
  the day bar's white highlight slides with the pager (driven by its onMove, following the finger); the rundown's rows no longer
  rise in turn. "Guide" on the hub is the system's secondary control (an outline at the control edge, bone words, an arrow).
- Rejected: the white plate for Guide (the plate is the due move's; a link wearing it competes); chyron-line link text (yellow
  beside the move's yellow on the same view).
- Rests on: the story https://claude.ai/artifact/HxS3nW2FiH2xoDtvHBAF8x (published version 10, labelled "v11").

## 2026-11-15 · Bands is the hub; the look switch and the other looks are gone
- Decided by: the user ("I agree, do that with the other four and the full build")
- What: hub/bands.tsx is the real hub's Your shows on the couch hubs (focus and first-week shapes); hub/looks.tsx, the admin look
  switch, the couch's face row (`CouchRow`), On now, the posters on a couch's hub, the marquee and the channel grid are deleted.
  The solo hub keeps its posters (they turn over to your games; the tour's Flip step runs only there).
- Rejected: Your week, the couch first, Previously on · Next time (the user's pick of Bands, story version 5 on).
- Rests on: the story https://claude.ai/artifact/HxS3nW2FiH2xoDtvHBAF8x.

## 2026-11-15 · A just-finished sports score waits behind a tap for 36 hours
- Decided by: the user (agreed with the recommendation)
- What: a game of one of your teams (or one you're watching as if live) finished less than 36 hours from its start shows "Final"
  with no score on the scoreboard until you choose; past that its score shows as any other's, unless Hide sports scores is on.
  This changes the rule that a sport's results show straight away: only on the hub's scoreboard and only for your teams' games.
- Rejected: showing the final at once (the user's missed Patriots game); hiding every final (the scoreboard then says nothing).

## 2026-11-15 · Watch it as if live is kept with the account, and asked for by a tap
- Decided by: the user ("I'd see the game and tap on it, then, still not wanting any spoilers, have the option prompted to me to
  watch live")
- What: a tap on a hidden final opens a sheet named for the matchup: Watch it as if live (a `sports_recordings` row, migration
  0438) or Show the score (this session). A game you're watching says Watching on its card, Started everywhere (useGameScore hides
  a recorded game on every surface, the team sheet included, which closes the leak the per-phone version had), and its tap asks
  I've watched it (the row deleted, the score shown) or Keep hiding.
- Rejected: two chips on the card itself (a mis-tap shows the score); keeping it per phone (another device spoils it).

## 2026-11-15 · Away stays a hint; the plate's art is still; "Your team" tags are off
- Decided by: the user (agreed with the three recommendations)
- What: someone away (behind, and not on since the latest aired) is faded with a dotted trail to the latest episode, never a
  "last seen" time; the plate's art no longer pans (`nd-kenburns` off UpNext); step 5's face wall carries no "Your team" tag.
- Rejected: a last-seen time (a fact about someone they didn't choose to share); the slow pan (motion on a hub that should be
  still); a quiet "Your team" mark on the wall (the game's own pages say it).

## 2026-11-16 · Step 8, notifications then waivers: built, waiting on the user's review
- Decided by: Claude, through the three skills in order (Intent's spec, PFD's first view, Impeccable's shape and build), one check
  (PFD evaluate 73; Impeccable critique 27/40, a reviewer that saw neither PFD's findings nor the session's reasoning, and the
  detector), one batch, one confirming look
- What: one grammar for every push (the news first, number first; where it's from, then what to do; a tap on the thing), one
  reminder per person, show and episode; the bell as New and Earlier by time, an icon per kind, done reminders gone, no due row;
  waivers led by the move on the strip's plate, the best three free under it with points by episode on one scale and a one-tap
  claim, the sticky foot and the seconds countdown gone.
- PFD settled the spec's two open questions: the bell by time only (show groups inside New and Earlier would be four headings and
  break newest first); Who's free on the page as three options under the move (five would push Your team out of the first view).
- Kept against the critique: the show's name first in every bell row (PFD's question: where the show is said).
- Rejected: a countdown ticking seconds (a casino's pressure); yellow for "new" in the bell; the show's art on every bell row;
  a claim that silently drops its backups (Switch opens the picker instead).
- Rests on: docs/design-round/step8-notify-spec.md, -first-view.md, -shape.md, -check.md, -critique.md, -pfd-eval.md; the story https://claude.ai/artifact/3TnbLJWK2aXzCByi9qfeyP
  (frames in .ui-atlas/stories/step8-notify/ and step8-waivers/; scripts/dev-test/notes-fixture.js and story-waivers.js new).

## 2026-11-16 · Waivers: who's leaving on the plate, Swap opens the picker; no options on the page
- Decided by: the user ("at a glance I didn't see the All 4 free, also it's not clear at first who I'm replacing because the picture
  of Carter isn't there... I'd rather the Swap button exist and it bring up Who comes in for Carter; the same for waivers through a
  week"), agreed by Claude; how, through Impeccable
- What: an owed spot is a plate with who's leaving by face, "Replace Carter", "Out · Ep 5 · by Wed 8:00 PM · in 2 days" and Swap (the
  page's one yellow) opening the picker; once claimed, the incoming face with the leaver small at its corner and Change. Your team
  shows their place as a blank slot (dashed, "Open spot · Carter's · out Ep 5"; claimed, the incoming face faded,
  "Rob, coming in": the user, "a visual blank team slot is the better UX"); a swap week has no Who's free; the ran week's Free agency is one button into its list.
- Supersedes: PFD's settling of the spec's open question (the three best free on the page, one tap to claim) and the critique's
  Switch fix. The bars stay, in Your team and the picker.
- Rejected: options on the page (they read as the whole choice; the person leaving wasn't shown).
- Rests on: the story https://claude.ai/artifact/3TnbLJWK2aXzCByi9qfeyP version 2.

## 2026-11-16 · Step 9, Chat (a light review): built, waiting on the user's review
- Decided by: Claude, through the three skills in order (Intent's spec, PFD's first view, Impeccable's look and build), one check
  (PFD evaluate 76; Impeccable critique 27/40, unanchored), one batch, one confirming look
- What: days, with each episode's airing as a landmark in the stream (the episode chip: "Ep 5 · aired 8:00 PM"), only where talk
  follows it; one reveal line per episode carrying its day; the fold led by Reveal Ep N, "Show them anyway (may spoil Ep N)" a quiet
  link; day dividers quieter; "Message the couch"; your own reaction not yellow.
- Rejected: one reveal line per person (a third of the view was chrome); the stream by episode alone (a conversation is in time);
  a sticky progress control (the landmarks carry where you are).
- Rests on: docs/design-round/step9-chat-spec.md, -first-view.md, -check.md, -critique.md, -pfd-eval.md; the story https://claude.ai/artifact/Dpc8fXXdpnHw5vJkhAvNnc (frames in
  .ui-atlas/stories/step9-chat/).

## 2026-11-16 · The castaway sheet is one part with a lens, Counted by, on the sheet
- Decided by: Claude (default, inside Phase 0 decision 9; asked in the spec's open questions)
- Why: the user stumbled showing a relative the app: a castaway from the Cast tab and the same castaway from a game page read as
  two different things (step 2b's sheet and step 5's, never merged). One sheet with the context named ("Counted by Weekly Lineup")
  explains the only real difference, a game's points, and reuses the Cast tab's own control for it.
- Rejected: two sheets kept and restyled alike (the stumble was structural, not a colour); the game's points only inside its row
  under In your games (the game page's player would scroll past the show's moments to reach the chart step 2b gave them first).
- Rests on: docs/design-round/drill-person-sheet-spec.md; the before frames in .ui-atlas/stories/person-sheet/before.

## 2026-11-16 · A stat on a sheet opens its board; the board lists everyone, those without it last
- Decided by: Claude (default, from the user's example: "2nd in never having someone vote them … tapping into that to see a
  castaway list sorted by" it)
- Why: the user asked for a castaway list sorted by the stat; everyone without it are part of that list's answer ("who never
  did?"), so they stay, last.
- Rejected: opening the Cast tab's table sorted by the stat (leaves the game you're in, and the table's other columns bury the
  one asked about; the board links to it instead); the stats page as the level (a pushed page sits under every sheet).
- Rests on: docs/design-round/drill-person-sheet-spec.md, "The stat's board".

## 2026-11-16 · Compare with… opens one picker everywhere
- Decided by: Claude (default)
- Why: a game page's sheet stack has no face wall to pick from; one picker (the wall in a sheet) works from every context, so the
  button does the same thing everywhere.
- Rejected: the Cast tab's picking mode on the wall kept beside a picker elsewhere (the same button, two flows).
- Rests on: docs/design-round/drill-person-sheet-spec.md, block 8.

## 2026-11-16 · The one sheet keeps the bio, what they hold and their properties; the stacked chart stays
- Decided by: the user, mid-round, from production's Cast tab sheet (Sharonda Cox at Episode 7): "there's a bit of beauty in the
  stacked bar chart here. but i could be convinced against it. what i cant be convinced against is the bio, what they hold, and
  properties on this view"
- What: the who block carries the cast-properties work (live since 2026-11-16, master 4ab2e026) in every context, a game's lens
  included: the group and the show's properties, the billed bio line, still in or out, what they hold now, the billing's line.
  The stacked chart stays (one chart part, a stat one colour for the season, in both lenses).
- Also: the round's branch had been cut from the master before cast properties; it was brought up to origin/master (ff043c48)
  and the round's work put back on top (one conflict, cast.tsx: the property chips and the wall's filter kept, the old picking
  mode gone). The local database took migrations 0439-0441.
- Rests on: the user's screenshot; .ui-atlas/stories/person-sheet/before/real-cast-sheet.jpg (the same view, rendered).

## 2026-11-16 · The person-sheet round: built, waiting on the user's review
- Decided by: Claude, through the three skills in order (Intent's spec and drill tree, PFD's first view, Impeccable's shape and
  build), one check (Impeccable critique 27/40, dual-agent: an unanchored review and the detector in the page; PFD evaluate 72), one
  batch, one confirming look (two slips of the batch fixed in it, listed in the check)
- What: one castaway sheet from every way in, at the context you came from (Counted by), the bio, holdings and properties on it
  everywhere; every number on it a door (a stat to its board, a chart column to the story's episode, a game row in place to its
  holders, a holder to their sheet in that game); the stats page's and Tonight's Stats card's ranked rows open the sheet.
- Rejected: a game's points only inside its row (the lens explains the points the relative stumbled on); 17 rows of nothing under
  a rare stat's leader (a face grid once they outnumber); "Rank of 21" over a count (the count first, its rank in words); a filled
  bone plate for a chosen lens (raised and outlined: it outshone the face); Free in a shared game.
- Open for the user: which three stats take the chart's colours; the lens on the sheet; the Compare flow (wall picking to a picker
  sheet); the next pass's order (drill-audit.md).
- Rests on: docs/design-round/drill-person-sheet-*.md, drill-audit.md; the story https://claude.ai/artifact/P42w4GSchZfx7SHwf4Uxsn
  (frames in .ui-atlas/stories/person-sheet/).

## 2026-11-17 · The chart's colours: the three most frequent stats, the one that separates castaways, the rest grey
- Decided by: the user ("3 most frequent, 1 that differs the most, the rest"; worked out from the season's numbers for now, a
  show-specific order maybe later); the measure, the colours and the order by Claude, from the real Survivor 51
- What: `src/new/show/season-colours.ts`. The three most frequent stats take Lake, Ember and Orchid in the rulebook's order (not by
  rank: at Survivor 51's Ep 7 and Ep 8 the same three swap ranks, and a stat changing colour as you watch is the rank-painting the
  dataviz rules forbid); then the stat castaways' counts are most spread out on (standard deviation of each castaway's count) takes
  Sky; everything else is Slate. The stack's 1px gap between kinds is 2px, at each segment's far end so a bar stays on its zero
  line. On the real Survivor 51 the fourth is "Voted with the majority" at Ep 7 and at Ep 8.
- Rejected: ratio measures of "differs" (coefficient of variation, Gini): on the real season both pick a stat one castaway has
  ("Chosen to join a reward", "2nd in the Immunity challenge"), a colour spent on one face of 21; the rate per episode played
  (it picks "Played an idol" on the strength of a castaway out early); Safe Teal for the fourth (in the chart set, but teal means
  good news, and a stat's colour carries no verdict); Sage (deutan ΔE 2.5 from Ember) and Rose (tritan 2.2); the control edge's
  grey for the rest (ΔE 10.5 from Orchid in normal vision, below the floor of 15).
- Known: Orchid and Lake stay close for deutan eyes (4.8, in the design system's chart set); Ember sits between them in the stack,
  the 2px gap separates kinds, and the key names each.
- Rests on: scripts/dev-test/season-colours.js on the real Survivor 51 through Ep 7 and Ep 8 (story-person-sheet.js --dump-stats);
  the dataviz validator; tests/season-colours.test.js.

## 2026-11-17 · Every cast photo opens their sheet; each dead end gets a verdict, not a door by default
- Decided by: the user ("every cast photo opens their stats"; "honestly judge if the dead end should be there or if there's a
  genuine use case for opening something")
- What: the drill pass's rules, in drill-audit.md: a photo whose tap is the screen's action keeps it (the sheet carries the action
  at its foot, or the name opens it); every dead end in the audit is judged, a door only where someone would really want one.
- Rests on: docs/design-round/drill-audit.md.

## 2026-11-17 · The castaway chart's options, rendered for the user's pick (the key, then the form)
- Decided by: waiting on the user. Rendered at their request, on real seasons (Survivor 51 at Ep 7, Survivor 49 through the
  finale, The Traitors (US) S5 at Ep 3) and the test couch (a player's first views; a made-up stretch to 30 episodes).
- The user's constraints, all standing: seasons up to 30 episodes (Big Brother, Survivor Australia); sports excluded (they get their
  own components); nothing may push a player's points in each game out of the first view; the sheet is as useful to someone who only
  watches (moments) as to someone who plays (points), and points get a selector of your games where they count differently.
- The options: today's stacked chart; 1, the moment grid (a row for each kind, a dot in each episode it happened, in Their numbers'
  place, fitting 30 episodes, folding after five kinds); 2, bars against the cast; C, the colours on Their numbers' rows; 1+, Points
  for a player (a plate a game with its points, games counting the same sharing one) and What they did (the grid) for everyone,
  replacing Counted by and In your games. Recommended: 1+. The key's three earlier options (one kind a line, two columns, rows) are
  superseded by the choice of form.
- Open: for a long season, a column per round (Big Brother by week, about 13) as the season picker's round 7 already decided for
  the wizard, before falling back to 30 narrow columns.
- Rests on: https://claude.ai/artifact/L81dqjRLHL9a86bAdLWi7Q (frames in .ui-atlas/stories/person-sheet/charts/); the options run
  behind a TEMP switch in src/new/show/cast-sheet.tsx (`keyVariant`, localStorage gys_keyv; story-person-sheet.js --key-variant).

## 2026-11-17 · The castaway sheet is scored by the show: three classes of moment by the rulebook's points
- Decided by: the user ("take a step back… modify what is on production today": the chart coloured by standard scoring, negative,
  0 to 1 neutral, 1.5 and up good; Their numbers ordered by those points and coloured the same; a tap shows when it happened;
  amounts such as tips or points scored shown in their own way at the top; every game's place and points); the rest of the
  structure by Claude in the page spec, default while the user hasn't answered
- What: `docs/design-round/drill-person-sheet-scoring-spec.md`. A kind's class comes from its points for one at the viewer's mark:
  more than 1, a big moment; 0 to 1, a small moment; below 0, a setback (drawn under the line). The points are the rulebook's for
  the moment (the engine's suggested points, the season's or the couch's own copy), not a game's own changes, which live in that
  game's row. An amount (a moment the rulebook asks for as a number, with no test) is a figure of its own, never a moment.
  Counted by leaves the sheet (the chart never changes meaning); In your games stays above Their numbers (the user's earlier
  constraint: a player's points per game never pushed out of the first view), each row with the castaway's points and place there
  whether or not they're yours, the game you came from first and open.
- Rejected: the season's colour per kind (decided earlier today): three classes mean the same on every sheet and show, and the key
  never grows with the names; a show-points total (beside a game's points it asks which is right); 1.25 left between the classes
  (more than 1 is big, so the user's 1.5-and-up holds for every rulebook in half points).
- Rests on: the rulebooks on hand (Survivor 51 and 49, The Traitors 5, Below Deck's draft); the dataviz validator on the sheet's
  ground: Night Safe Teal #35b5a5, the edge grey #75708a, Ember #f2804b (colour-blind ΔE 12.5, normal 19.3, all 3:1 on #221f2c);
  Studio #0b7568, #8e889c, #b4541c (9.5, 17.0, all 3:1).
- Open: setbacks in Ember (DESIGN.md's Red Is For Leaving: "losing points is not an elimination; use… a down chart bar") or in red
  as first asked (Night #f2545b also passes: colour-blind ΔE 8.1 from the grey). Rendered both ways for the user.

## 2026-11-17 · The scored sheet's check, fixed in one batch: one scale, one rank form
- Decided by: Claude, from the round's one check (docs/design-round/drill-person-sheet-scoring-pfd-eval.md, 74/100;
  drill-person-sheet-scoring-critique.md, 28/40)
- What: every chart on its season's busiest episode (a game's weeks on that game's whole cast) so a quiet castaway looks quiet;
  small moments drawn at half the bar's width at first, then back to the full width (the user: "the gray is not matching up");
  the count over a column is what's over the line (a setback's count under its bar
  stacked on the episode number, so it went); one rank form, "T10 of 21", as the games' rows say it; Their numbers headed "By the
  show's points"; "See all 21" inside the opened row; every chart and strip spanning the sheet's measured width; classes said to
  screen readers; the amount figure at 22 px; `--nd-amount` for its bars (Bone; #7d7566 on Studio); the board's framed row back on
  its rails (`w-full` beat its wider width).
- Left open: the winner styled as voted out (BACKLOG 96: a data fix for every surface); a game's points about 630 px down from its
  page (the header could carry them: the user's call); Outlast's row opening to one holder line; "Who has them in: Nobody".
- Rests on: https://claude.ai/artifact/2JSLEE5VNek5qmRgpY9Sq2 (frames in .ui-atlas/stories/person-sheet/score/).

## 2026-11-17 · The castaway sheet lists the couch's active games, yours or not
- Decided by: the user ("I meant couch games that are still active"), answering the spec's open question
- What: every game on the couch that has the castaway and isn't over by the viewer's mark or archived (the game view's `over` and
  `archived`), each with their points and place there; a game the viewer doesn't play is read at the viewer's own mark (the
  read-only path season-games.ts already has), asked for by the sheet alone so the shared games read's other users don't change.
  The section's label follows: "In the couch's games".
- Rejected: only the viewer's games (the first reading); finished games kept (a finished game's points are history, not "now").
- Open: a fourth class for great moments (the user: "unless we want a fourth value to distinct good from great").

## 2026-11-17 · The scored chart stacks its classes with no gap
- Decided by: the user ("make sure there's no gap between neutral gray and green")
- What: `Columns` takes `gap` (2px by default, kept for the season-colour stacks); the scored chart passes 0. Teal, grey and Ember
  are far enough apart without it (colour-blind ΔE 12.5 at the closest pair).
- Open, proposed to the user: bands from each rulebook's own spread (its typical moment, the median of its scoring moments' points):
  setback below 0; neutral up to half the typical moment; good; great from 1.5 times it (a brighter mint #8fe6d8 over Safe Teal:
  a darker "good" teal fails against the grey for colour-blind eyes, ΔE 3.5). Tested on the nine rulebooks on hand.

## 2026-11-17 · The scored sheet is built: four bands from each rulebook's typical moment, the couch's active games
- Decided by: the user ("lets build and implement!", on the four bands; "order of the stack matters, setback on bottom, then
  neutral, good, great on top")
- What: `src/lib/game/moment-bands.ts` (`typicalOf`, `bandOf`, with tests): setback below 0; neutral up to half the typical moment;
  great from 1.5 times it; good between. `cast-stats.ts` sends `typical` (the median of the points of every moment the rulebook
  scores, not its ways out nor an amount) and each stat's `points`. The chart stacks neutral, good, great from the line up, setbacks
  under it; the key reads Great, Good, Neutral, Setbacks. Tokens `--nd-band-great/-good/-neutral/-setback` (Night #8fe6d8,
  Safe Teal, #75708a, Ember; Studio #06463f, #0b7568, #8e889c, #b4541c), `--nd-amount`. In the couch's games: `couchOthers` in
  season-games.ts behind the games read's `?others=1` (the sheet alone asks, `useCouchOthers`), games over or archived dropping off,
  two games of one kind named apart. The TEMP options (keyVariant and every variant) and the season-colour rule
  (season-colours.ts, its test and script) are gone; Counted by left the castaway sheet (the board's Who has them in and the
  athlete's sheet keep LensControl). The test couch gained `new-fixture.js sideGame` (story-person-sheet.js `--side-game`).
- Rejected: a fixed line at 1 point (rulebooks pay on different scales: Survivor 49's rewards +1, 51's +2); the top value as the
  anchor (one big finale moment would squash the bands); great at twice the typical moment (Survivor's immunity win would be only
  good, Dancing with the Stars would have no great); red setbacks.
- Rests on: https://claude.ai/artifact/2JSLEE5VNek5qmRgpY9Sq2 (version 3; frames in .ui-atlas/stories/person-sheet/final/);
  unit tests 2420/2420; check-game-page.js on the test couch (4 games, 0 failing).

## 2026-11-17 · Great is the deeper green, good the lighter one
- Decided by: the user ("dark green should be great, and light green is good")
- What: on Night great is Safe Teal (#35b5a5) and good the mint (#8fe6d8), the reverse of the build; Studio already had the deeper
  teal for great (#06463f over Safe Teal #0b7568). The same four colours, so the validator's all-pairs result stands.

## 2026-11-17 · A season's winner and finalists keep their colour everywhere (BACKLOG 96)
- Decided by: the user ("fix backlog 96")
- What: who finished comes from the format's end-of-game exits (`selectors.ts finishOf`: the winner's exit "won", any other
  end-of-game exit "final"), the same rule a game's view already used for `knocked`; the season stats carry it as `finish`.
  `src/new/show/finish.ts goneHome` decides every grey and red: the castaway sheet (the photo, "Sole Survivor · Ep 13" in the
  good-news colour or "Finalist · Ep 13 · …", no red episode and no "went home"), the face wall (a Finalists group, the winner
  first, before Out), the rank view, boards, the story's last line and the hub's recap. A game's own faces grey on `knocked`
  instead of `left`, and a game sheet's row says Won or Finalist.
- Rests on: tests/finish.test.js; the real Survivor 49 (Savannah, Sage, Sophi) in https://claude.ai/artifact/2JSLEE5VNek5qmRgpY9Sq2
  (version 4); check-game-page.js on the test couch.

## 2026-11-17 · The draft room and waivers open the castaway's sheet, the screen's action at its foot (the drill pass, step 2b)
- Decided by: the user ("continue with 2b", under the two rules: every cast photo opens their sheet; each dead end gets an honest
  verdict); each verdict by Claude, default, in docs/design-round/drill-audit.md
- What: in the draft room, taken tiles (read-only), your slots, the Picks board's cells (in the room and once it's done) and the
  queue's rows open the castaway's sheet (DraftFaceSheet), its foot saying who has them or carrying Queue and Draft; in waivers,
  the spot plate's faces, the claim picker's photos, and Everyone's moves (the castaway someone got; the person, their season in
  the game). Seat heads, the clock, the order, the blind reveal, the run's slides and the picking order stay dead ends.
- Why: the picker is a list worked down in order (a pick, then backups), so its row keeps its one tap and the photo is the door,
  the rule's photo, with the row's tap at the sheet's foot (Pick, Add as a backup, Take out) for whoever looked first.
- Rejected: the whole picker row opening the sheet, the draft's way (a tap more for every pick and backup); the name opening it,
  the rule's other way (the name is where a thumb lands to pick).
- Rests on: scripts/dev-test/check-drill-doors.js, its draft and waivers sets (24 pass); the story, version 3.

## 2026-11-17 · A blind draft's slot opens the sheet instead of taking them out on one tap
- Decided by: Claude, default, under the user's rule (every cast photo opens their sheet)
- What: a filled slot in the blind draft opens the castaway's sheet with Take them out at its foot, as a wall tile opens it with
  Add to your team.
- Why: the slot was the one photo on the screen that did something else, and a stray tap took a pick off.
- Rejected: keeping the one-tap removal (one tap faster, but a tap on a face would mean two things on one screen).

## 2026-11-17 · An episode opens over a sheet as the night itself: the Episodes tab's page, one part, as a level
- Decided by: Claude, default, from the rules the user set for the drill pass (every episode on screen opens the level it names;
  every level is a sheet over the last, back one at a time; the castaway sheet's precedent, one part from every way in)
- What: a castaway's story ("Episode 4 ›") and their status ("Out · Ep 4 · Voted out ›") open the night: the episode page's own
  body (episodes.tsx EpisodeNight, which the page renders too) in a sheet over whatever's open, ‹ › through the episodes you've
  seen. Its jumps (a game's line, Discuss, Replay) leave the sheets as any jump from a sheet does. A game's episode stays that
  game's own level (everyone's plays that night).
- Why: a pushed page sits under every sheet (z 70 against 81), so the page can't open from one; the body as a level keeps the
  stack, and back steps down one level.
- Rejected: lifting the pushed page over the sheets (pages under sheets is the layering every back relies on, and the page lives
  on the Episodes tab alone); a night sheet of its own (a near twin of the page, BACKLOG 97's worry); closing the sheets and going to
  the Episodes tab (back would land without them); leaving the story's episodes dead ends (they name the episode).
- Rests on: docs/design-round/drill-audit.md, step 3; check-drill-doors.js story-night and status-night.

## 2026-11-17 · A game's weeks and numbers open their week in place, or that castaway at that episode
- Decided by: Claude, default (the drill audit's rows 7 and 8)
- What: a week's heading in a person's season turns the lineup above to it; a compare's week (chart or table) turns its heads to
  it; a number in a person's season or the game table opens the castaway's sheet at that episode of their story; a matchup's
  best lineup opens the two side by side that week; a lineup's played-week title opens everyone's plays that week, as other
  games' titles already do. The castaway sheet's game weeks and stat strips open their story in place, as its chart already did.
- Why: the week is already on the sheet you're in (the lineup above, the heads), so it changes there and back still takes the
  sheet; a castaway's number asks why, and their story that episode answers it.
- Rejected: a week heading opening the game's episode level (everyone's plays) from a person's own season (the question there is
  their week); the game table's headings opening anything but their sort (sorting by a week is that table's job).
- Rests on: check-drill-doors.js lineup-title, season-cell, season-week, table-cell, compare-week, strip-story.

## 2026-11-17 · Chat's landmark for an episode you've seen opens the episode's page
- Decided by: Claude, default
- What: the landmark's chip ("Ep 5 ›") is a link to the episode's page on the Episodes tab, whose back says Chat and whose Discuss
  comes back; an episode you haven't seen stays a plain divider.
- Why: mid-chat ("who went home again?") is when the page is wanted, and the divider has no tap of its own to lose.
- Rejected: leaving it a divider (the page is a tab away, but the episode is named right there).
- Rests on: check-drill-doors.js chat-episode.

## 2026-11-17 · The hub: the profile's numbers open where they're compared; Previously on opens its faces and nights
- Decided by: Claude, default, under the user's two rules for the drill pass
- What: on the profile, your place opens the Power rankings, your best finish its game's page, Called it By the numbers (the sheet
  closes in the same tap; back lands on Home). Previously on loads its show's own drill (useShow): its faces open their sheet and
  its episodes the night, as levels over the page. A Row with nothing behind it is a plain row. The bands' faces stay part of the
  band's link.
- Why: a page can't open over a sheet, and the profile's other rows (your best show, Admin, Settings) already leave it; Previously
  on is a page, so levels open over it and back returns to it.
- Rejected: the rankings as a sheet over the profile (a near twin of the page); the bands' faces as doors (24 px marks inside the
  band's own link: a door there steals the band's tap and misses).
- Rests on: check-drill-doors.js profile-place, profile-called, po-last, po-gone, po-still, po-episode.

## 2026-11-17 · Sports: an athlete opens their sheet, a team its sheet, a game in an athlete's log that game's sheet
- Decided by: Claude, default, under the user's two rules for the drill pass
- What: a sport's Players tab's rows open the athlete's sheet; its team headings and a sport's Cast tab's open the team's sheet
  (the roster read now carries each team's id, from its games' sides); an athlete's game log opens that game's sheet (the log now
  carries each game's event). Past seasons and the athlete chart stay.
- Why: a sports fan's levels are the athlete, the team and the game, and each already has its sheet; the night (the episode's page)
  reads as a show's for a game ("Nobody went home this episode"), so a game opens its own sheet instead.
- Rejected: the night for a game in the log (the page's wording is a show's, BACKLOG 100); a past season's row opening anything
  (nothing sits under it in the app).
- Rests on: check-drill-doors.js's sports set (roster-person, roster-team, athlete-log, cast-team) on a stand-in ESPN.

## 2026-11-17 · Start a game's Round 1 tries four structures: the menu, the sentence, the interview, the slip
- Decided by: Claude, default (the plan listed five models, none decided)
- What: A starts from ready games (made-for first) filtered by length chips that never hide a game; B is the game as one sentence whose clauses are its controls; C asks who's playing, what it asks of everyone, then how long; D builds from what you do, then legs like a bet slip. Describe a game and Surprise me ride in all four.
- Why: the four answer the open structural questions differently (the order: how long, all at once, effort, what; the doors; how depth is reached), so the pick settles them.
- Rejected: Describe first as a fifth direction (the measure is taps; it waits about 40 s on a bot capped at 10 asks a day; Joanna and Andrew won't type).
- Rests on: docs/PLAN-start-a-game-redo.md Round 1; docs/design-round/wizard-r1-spec.md.

## 2026-11-17 · Start a game labels a game's pieces by the person's question, in twelve groups and four layers
- Decided by: Claude, default
- What: What you do · How long · How you win (the game's three parts) · Your team · The questions · What scores · Bets · Twists · Over the season (Add to it) · Who's playing · When moves lock · The details. Each piece has one home.
- Why: the schema's eight groups follow where a piece sits in a spec, not the question a person is answering; the four layers keep the first view to the game itself.
- Rejected: the schema's groups as labels ("What settles it" is the engine's question, answered by the question a person picks).
- Rests on: docs/GAME-PIECES.md "Thinking up a game"; docs/design-round/wizard-r1-prep.md §1.

## 2026-11-17 · The bot you play against is a seat in Who's playing, never the same control as Beat the bot
- Decided by: Claude, default
- What: Me and the bot sits with the couch and Just me; Beat the bot stays a rule a question can have, under Twists.
- Why: the plan's E1 makes the bot a seat that answers as a person does; Beat the bot is the AI's call as a bar, a different game.
- Rejected: one "Play the bot" control for both (task 5 and Beat the bot would read the same and play differently).
- Rests on: docs/PLAN-start-a-game-redo.md, "Decided for this plan".

## 2026-11-17 · A piece the engine can't make yet shows where it would live, saying it's coming
- Decided by: Claude, default
- What: live calls (A15), 2-on-1 (C8) and a pair of people as an answer (E3) appear in their group, dashed, with what they wait for; nothing starts with them.
- Why: task 9 needs a place, and a hidden piece can't be found later; a dashed one says what it needs (the user's U0 rule for what can't be chosen).
- Rejected: hiding them until built.
- Rests on: docs/PLAN-start-a-game-redo.md task 9; the user's "picks only flow down" (U0, 2026-11-07).

## 2026-11-17 · The hub's Start a game asks which show first, unless the couch has only one
- Decided by: Claude, default
- What: from the hub, a short list of the couch's shows (the next to air first); one show skips it.
- Why: today's hub start opens the wizard on whichever show airs next (story-start-wizard.js hub-pick: the crew show), so someone wanting Survivor has to back out.
- Rejected: today's behaviour.
- Rests on: .ui-atlas/stories/wizard-r1/before/hub-pick.jpg.

## 2026-11-17 · One episode at a time: three looks mocked, A recommended (awaiting the user)
- Decided by: Claude (recommendation; the user, from Traitors 5 in the real app: "I can view just episode 9, the UI forces you to jump to the latest. We definitely need a natural and intuitive way to progress one by one")
- What: the behind question names one episode ("Seen Ep 9?"); the range is one deliberate tap in. Three forms mocked behind ?step=a|b|c (TEMP-UI, src/new/show/step-through.tsx): A the next one, B pick how far (tiles), C move your face (the ruler's stops). Shared by all three: the guard names one episode with the range on its own row; Yes plays that episode's recap (not the latest's); the recap's end offers the next; Back from it is Not yet; after Not yet the line keeps its shape (Seen Ep 9 / Watch along); the question is no longer a door ("Through Ep 8 ›" is).
- Why: the range question had no answer for "just 9" (both answers false for the commonest state), its Yes played Ep 10's recap and skipped 9's, and Not yet left no way to say Ep 9 was seen. A is the only look whose autopilot tap can't spoil and it adds nothing to the first view (PFD 81, critique 30/40; B 72 and 23, C 70 and 24).
- Rejected: B and C as the default (each makes every out episode an equal target, the over-claim one tap from the first view); inferring what was seen (the 2026-11-15 rule).
- Rests on: the story https://claude.ai/artifact/9xESHEqUcnNQHqauR6mnyD; docs/design-round/step-through-{spec,first-view,shape,pfd-eval,critique}.md; scripts/dev-test/story-step-through.js and step-fixture.js.

## 2026-11-17 · Every direction's ready games come from one game library
- Decided by: the user (a game library with common built-in games, 2026-11-17, with BACKLOG 93); its shape Claude's default
- What: the library holds the built-in games (the eight kinds, and built-in games that leave a part open), the season's made-for games, and later games other couches publish, shown as coming until built. A's list is the library; B, C and D open it from Another game, I know the game and Every ready game.
- Why: one source for ready games keeps them the same in every direction and gives BACKLOG 93 its place now.
- Rejected: the library as a fourth door beside the directions' own (it would be a second list of the same games).
- Rests on: docs/BACKLOG.md 93; docs/PLAN-start-a-game-redo.md "One game library".

## 2026-11-17 · Built-in games can leave the moment open: Who does it most? and the one-moment draft
- Decided by: Claude, default (for the user's end goal: who cries the most, guessed or drafted)
- What: two built-in games whose moment the starter picks; the engine checks the game once it's filled (both play on Survivor 51 with crying added).
- Why: the silly-moment game should be found by what it is ("who does it most"), with the moment as its one choice.
- Rejected: reaching it only through a question's settings or Describe (the measure is taps; the moment is the point of the game).
- Rests on: .impeccable/mocks/wizard-r1 engine checks (questions settled by moment most; a draft scored by one moment).

## 2026-11-17 · One moment picker wherever a game names a moment, saying what adding one does
- Decided by: Claude, default
- What: the season's suggested moments (proposed: rated when the season is set up, so one tap adds one), the show's own, or something typed for our AI to check (about 40 seconds). Before adding, it says the moment becomes the season's for every couch, counts from the next episode, and scores only in games that name it.
- Why: added moments are the season's rulebook's (G1 part 4), so the reach and the start are facts the starter should know before choosing.
- Rejected: typing only (a wait every time, and nothing to start from for someone with no word in mind).
- Rests on: src/lib/server/added-moments.ts; docs/GAME-PIECES.md "Custom moments".

## 2026-11-17 · Start a game: the four Round 1 directions are set aside for the user's gallery of bases
- Decided by: the user ("not of these work … I don't see a simple way to do head to head or teams or betting"; their direction: a big scrollable page of every base a person would name, as squares with monocolor icons, sorted by human categories, then drill-down modifiers)
- What: the gallery (56 bases on a show, 13 on a sport, nine categories, search, tonight's game as one line above), a base's screen (ready-made versions, popular changes as one-tap squares, four headline rows: how long, who's playing, compete, bets; More changes for the rest), drill-downs as squares. A base is an entry point: head to head, teams and betting are bases (three taps) and changes on any game (two taps from its screen).
- Why: a person thinks "a head-to-head league", "teams", "a betting pool" as the game itself; the four hid them under change layers.
- Rejected: A the menu, B the sentence, C the interview, D the slip (the user's verdict).
- Rests on: docs/design-round/wizard-r1b-gallery.md; https://claude.ai/artifact/LWAkJjLjdvZNLCpMXHxRDL.

## 2026-11-17 · The gallery's own calls, each the user's to change
- Decided by: Claude, default
- What: tonight's game kept as one line above the gallery; nine categories with short chip labels and counts; a base in two categories where a person would look in both; what each base asks of everyone printed under its name; bases a show can't play left off its page, bases still to build dashed "Coming"; popular changes from the tracker's usage with that base; made-for games inside their base as "Ready-made for Survivor 51"; icons one placeholder per category until nano-banana.
- Why: the user's structure settles the page; these fill what it leaves open, each chosen for the eleven tasks (Out of a hat findable as "Nothing to do" for Joanna's starter; the one tap for tonight from U0).
- Rejected: made-for games as a category of their own (a second list of the same kinds); listing every base on every show (bases a show can't settle would only refuse).
- Rests on: docs/design-round/wizard-r1b-gallery.md "Calls made here".

## 2026-11-17 · One episode at a time: A, with Up to… and air dates (built behind ?step=a; awaiting the word to ship)
- Decided by: the user ("I like A but we can do one more additional control": a button on the Yes row to set the episode manually, then "a recap of episodes X-Y or skip to latest which will just show Y"; and air dates, "because a real watcher isn't always counting episodes")
- What: the guard's Yes row gains **Up to…**, opening a picker in the sheet (the episode ledger's rows from the first one out, each with its air date; EpisodeLedger takes `from`); a later pick asks **Recap Ep 9 to 12** (each recap in turn, via the recap's next) or **Skip to Ep 12** (its own only; on a show you play the reveal moves every game there). It replaces round 1's "I've seen Ep 10 too" row and "Somewhere in between?" link. Air dates: "Aired Nov 7 · 2 out" under the question, "aired Sat, Nov 7" on the guard, a date on every picker row, "Ep 9 aired Nov 7" after Not yet (the weekday inside the last week, the date before, as clock.ts's airedAt).
- Rests on: the story https://claude.ai/artifact/9xESHEqUcnNQHqauR6mnyD (version 2); src/new/show/step-through.tsx.

## 2026-11-17 · A change opens into its own controls, each held to the engine's range, with an example where numbers meet
- Decided by: the user ("Each modifier can expose ui inputs. Like betting certainly has many possible inputs and controls"); the control kinds Claude's default
- What: choosing a change's square opens its controls underneath: chips with Other… for numbers (the entry held to the engine's range and saying it), segmented choices whose words carry the consequence, steppers for small whole numbers, checklists for which-ones, switches only for a true on or off; rare controls under More options; every control on its default; an example card working the numbers through for bets, tickets, lives and buybacks, replacements and multipliers.
- Why: the engine's numbers are the real list of what a change can set (GAME-PIECES "Size limits"); showing a bet worked through beats describing it (PFD's demonstrate, don't describe).
- Rejected: sliders for amounts (imprecise on a phone, and the ranges run to 10,000); every control shown at once (the casual starter never needs most of them).
- Rests on: docs/design-round/wizard-r1b-gallery.md "Each change's controls"; frames g12 to g19.

## 2026-11-17 · One episode at a time shipped: A, Up to…, air dates, your GIF slot on each recap's end, and Live's card
- Decided by: the user ("Okay implement this commit and push to master"), on Claude's take for GIFs: "your own slot in the couch's GIF row" on each recap's end, never a pop-up, a list to work through or a push
- What: the switch and looks B and C are gone; behind on an airing show, Tonight asks "Seen Ep 9?" with "Aired Nov 7 · 2 out" (step-through.tsx), the guard has Up to… (the picker, then Recap or Skip), after Not yet the line keeps its shape, Back from a recap is Not yet. Each recap's end has the couch's GIFs for that episode with your slot first (react.tsx EpisodeGifStrip, the same strip as Tonight's Last time, four across there), replacing the plain Add your GIF; Recap Ep 9 to 12 ends each episode on its own slot, Skip to 12 only 12's. Live keep-up's card ("Episodes 9 and 10 have aired") answers with Seen Ep 9, opening the same guard, its "Seen some of them?" link gone.
- Rejected: a GIF pop-up after each episode, a "react to all four" list at a catch-up's end, a push or streak for GIFs (Joanna should never feel hustled).
- Rests on: the story https://claude.ai/artifact/9xESHEqUcnNQHqauR6mnyD (version 3); scripts/dev-test/check-step-through.js (30 PASS).

## 2026-11-17 · Every game previews how it plays in four cards, the third replaying an episode the viewer has seen with the game's points
- Decided by: the user asked for a short preview ("a season could possibly be ruined if friends join and they start only to find out the game doesn't play as they thought it would"); four cards and the replay are Claude's default
- Why: a real episode scored the game's way moves the decision from description to experience (PFD L4, Hertwig & Erev 2009); cards made from describeSpec and the engine's scoring can't promise a game the engine won't play; the viewer's own last-seen episode keeps it spoiler-free.
- Rejected: a rules page (it describes); a practice round (longer than short); a made-up example everywhere (kept only where nothing real can be shown).
- Rests on: docs/design-round/wizard-r1b-gallery.md "Version 3"; frames g21 to g24.

## 2026-11-17 · Ask the couch first sends the game and its preview to the couch before it starts
- Decided by: Claude's default, from the user's worry about friends joining a game that plays differently than they thought
- Why: the people who'll play see the same preview and say they're in before anything is set; the maker can still change the rules until the start.
- Rejected: a vote that starts the game by itself (the maker decides when); a button beside Start (no room for a long game's name).
- Rests on: frame g25; the poll sheet's rows (src/new/show/polls.tsx).

## 2026-11-17 · Describe your game is the search field and the gallery's last row, and our AI's one turn interviews with its answers ready
- Decided by: the user ("a subtle 'GPT you game' … if it's possible for the got to essentially interview you in plain language that'd be huge"); one turn with ready answers is Claude's default
- Why: the bot takes about 40 seconds and asks are limited to ten a day, so an answer has to apply without another turn; our engine checks each answer's change with the rest.
- Rejected: a Describe button in the first view (not subtle); a chat that asks our AI again on every answer (minutes a game, and the asks run out).
- Rests on: frames g26, g27; src/new/couch/start-wizard.tsx AskResult ("Your call" sends a non-default answer back to our AI today).

## 2026-11-17 · Community games lead the gallery, our made-for games among them, and a community game's screen puts the engine's account before the maker's words
- Decided by: the user ("the 'community game section', which is assume would also have our made for games. We can just pretend the games that were generated are community too"); the screen's order is Claude's default
- Why: a ready game is the fastest start; made-for hooks are AI-written, and one of Survivor 51's 22 contradicts its rules (The Safety Net: "one life"; the game has two).
- Rejected: community as a tenth category (it isn't a kind of game); the maker's words first (they can be wrong).
- Rests on: frames g1, g28, g29; pages/s51.json wizard.made against describeSpec.

## 2026-11-17 · Each square says what its game is in everyday words, and Start a game's words say "guess"
- Decided by: the user ("descriptions that people who aren't used to the terminology could look at and read"); the square's line and "guess" are Claude's default
- Why: Best ball, Guillotine and Parlay mean nothing to someone new, and "call" reads as a phone call.
- Rejected: keeping what each asks of everyone as the square's line (it says how, not what); a glossary (one more place to look).
- Rests on: .impeccable/mocks/wizard-r1/bases.js WORDS, each written from the engine's rules for that game on Survivor 51.

## 2026-11-17 · A game's length shows in its square's corner, first on its screen as a strip of the season, and on Start's line
- Decided by: the user ("Im not sure how obvious the game length is"); the places and the strip are Claude's default
- Why: length is the commitment, and version 2 had it as a row near the bottom; the strip shows the episodes with their dates and a finale whose date isn't out; a length the engine won't take is dashed with its reason.
- Rejected: a length filter over the whole gallery (a step before every game, and the one-tap game already covers the next episode).
- Rests on: frames g4, g20, g24; bases.js lens (the engine's verdicts at three lengths).

## 2026-11-17 · The preview's replay falls back to an earlier season's episode, then to an example from the show's own moments
- Decided by: the user ("won't always work, new shows or the first time a show has been added to the app"); the order is Claude's default
- Why: only card 3 needs results; an episode the viewer has seen is the strongest demonstration, and an example built from the show's own moments and points still shows how points come in when nothing real can.
- Rejected: hiding card 3 when there's nothing to replay (the scoring is what people misjudge); the real cast in made-up events (read as something that happened).
- Rests on: docs/design-round/wizard-r1b-gallery.md "Version 4"; frames g23, g33; Below Deck 13 locally (six episodes out, no accepted results).

## 2026-11-17 · A game's length starts and ends at the show's own stages as well as at episodes
- Decided by: the user ("if the stages are know that should be a length option for both start and ending"); the strip by stage and the stage-made chips are Claude's default
- Why: shows split their seasons differently (Survivor 51 two stages, Below Deck 13 three, The Challenge 42 one), and the engine plays a span from or to a phase; fixed "till the merge" chips only fit Survivor.
- Rejected: version 3's fixed chips; a stage only as an end.
- Rests on: frames g30, g31; schema.js span (A3, A12 part 1); our check on both seasons.

## 2026-11-17 · Every game says how it can run, live or at your own pace, with the reason when only one works
- Decided by: the user ("a 'own pace possible' or 'live only' warning … if some games can only be played in a a certain way"); the row under How long is Claude's default
- Why: how a game runs decides whether someone who watches late can play, so it belongs beside its length; today's rules already say which starts allow which (paceAsked, PACED, DN 33).
- Rejected: a tag on every square (most games allow both on a season still airing); leaving it to Backstage after the start (a game that starts live stays live).
- Rests on: frames g4, g20, g30, g31, g32; src/lib/server/start-game.ts paceAsked and PACED; docs/PLAN-own-pace-games.md.

## 2026-11-17 · The preview runs on the real screens as the practice round, offered before the game exists, with Next always there
- Decided by: the user ("Could the preview also include what real screen would look like? Interactive maybe?"); using the practice round, and optional doing, are Claude's default
- Why: the real screens are what everyone will use all season, so recognizing them before the start removes surprises; the practice round already plays a throwaway copy on them with nothing saved; Next always there keeps it short for whoever only skims.
- Rejected: a separate demo built for the preview (two things to keep true); steps that move on only when you do the thing (the tour's rule, too long for a preview).
- Rests on: docs/design-round/wizard-r1b-gallery.md "Version 5"; frames g34 to g37; docs/PLAN-practice-round.md; src/lib/tour/practice.ts.

## 2026-11-17 · Made-up results in the preview use the real cast under the red Made-up results tag
- Decided by: the practice round's rule (the user, 2026-10-11); it replaces version 4's made-up names (Claude's default then)
- Why: the real screens show the real cast, and the shipped practice round already pairs real cast and rules with made-up results, tagged, never the real next boot first.
- Rejected: made-up names (version 4; the screens wouldn't look like the game).
- Rests on: docs/PLAN-practice-round.md "On this league"; frame g33.

## 2026-11-17 · Start a game keeps today's When moves lock, opened to show where the couch is and what each choice means for the people behind
- Decided by: the user (own pace "both that and a show that's airing but people watching at their own pace (couple episodes behind, watches the next day, etc)"); keeping the shipped control and showing the couch's marks are Claude's default
- Why: the shipped control already covers a day late (the next one airs) and a couple behind (when you've watched it), with the user's recommendation (2026-11-13) and BACKLOG 68's; what it lacked was who on this couch it affects and where a game syncs.
- Rejected: version 4's invented "How it runs" pair with Live first (it contradicted the shipped words and the recommended default); a warning only on aired seasons.
- Rests on: docs/design-round/wizard-r1b-gallery.md "Version 6"; frames g38 to g40; src/new/couch/start-wizard.tsx Pace; docs/PLAN-own-pace-games.md.

## 2026-11-17 · Closed, When moves lock names someone only when the setting would cost them a move, with the fix as one tap
- Decided by: the user ("I'm happy"), on Claude's recommendation for casual players
- Why: casual starters stay on the defaults and don't open settings, so a cost to a friend has to show closed; naming people every time turns the line into wallpaper; a name lands faster than a rule; a one-tap fix ("Wait for riley") beats a menu.
- Rejected: always naming who's behind (wallpaper); naming them only once opened (the starter who never opens it never learns riley's cut off).
- Rests on: docs/design-round/wizard-r1b-gallery.md "Version 6" (the closed state's table); frames g41, g42, g4, g30.

## 2026-11-17 · Community games are a collapsed section, first in the gallery, made for this season leading, each with a length badge
- Decided by: the user ("I think the community games should be a collapsed section. Then yes, #1 made for this season"), and their question "Would it be useful for the community games to have a length badge: stage, one episode, full season?" answered yes
- Why: the first view's job is the bases; a ready game made on this season's own stages is checked and always there, where likes start empty; length is the commitment, so a community row says it in the squares' words.
- Rejected: most liked first; community squares open in the first view (version 3).
- Rests on: docs/design-round/wizard-r2-spec.md section 1.

## 2026-11-17 · The bases keep their known names, each with its plain line
- Decided by: the user (Round 2's question: "Known names")
- Why: Outlast, Best ball and Survival pool are what players and the app already call them; the square's plain line teaches a newcomer, and search finds plain words too.
- Rejected: plain names ("Draft & watch"); a plain name with the known one as a tag (busier squares).
- Rests on: .impeccable/mocks/wizard-r1/bases.js WORDS, now src/lib/game/start-gallery/bases.json.

## 2026-11-17 · Start a game says "guess"; the game pages keep "call"
- Decided by: the user (Round 2's question: "Guess")
- Why: everyone knows "guess", and "call" reads as a phone call to someone new; where people already play, "call" stays (Weekly Calls, Called it).
- Rejected: "call" everywhere; "guess" everywhere this round.
- Rests on: docs/design-round/wizard-r1b-gallery.md "Plain words".

## 2026-11-17 · On a season that's finished airing, the gallery opens up: every game at your own pace, the engine opening what it can't yet
- Decided by: the user ("I want to push back that that is the technical limit and we should open it up much more of what's possible")
- Why: the user's own direction of 2026-11-09 ("the wizard for everything … the same limitless options"); start-game.ts PACED (the pool, Outlast, the lineup) marks what has its catch-up loop, not what a game can be.
- Rejected: leaving them off with a line; off entirely; dashed in place.
- Rests on: docs/PLAN-own-pace-games.md "Every game at your own pace, through the wizard"; src/lib/server/start-game.ts PACED; the plan's engine step E6.

## 2026-11-17 · A stage carries a short start name, from research, for How long's chips and the engine's words
- Decided by: the user (Round 2's question: "A short start name")
- Why: "Until Merged" names a state, not an event; "Till the merge" is what people say; research already names each stage, so one more word per stage is cheap, and the desk can correct it.
- Rejected: research's names as they are; generic words ("stage 2").
- Rests on: docs/design-round/wizard-r2-spec.md section 4; the rulebook's phases (a field to add, with research's ask and a catch-up).

## 2026-11-17 · The preview is the real screens: the practice round before the game exists; friends are offered it, never opened into it
- Decided by: the user (Round 2's questions: "Real screens are the preview"; "Offer it, don't open it")
- Why: the real screens are what everyone uses all season; the cards described them. A preview that opens by itself stands between a friend and the game.
- Rejected: version 3's four cards as the preview (cards first, then the real screens); opening it once on a friend's first visit.
- Rests on: docs/design-round/wizard-r2-spec.md section 6; docs/PLAN-practice-round.md.

## 2026-11-17 · Our AI's reply carries each answer's change, so the interview's taps apply at once
- Decided by: the user (Round 2's question: "Reply carries changes")
- Why: one turn is about 40 seconds and ten asks a day; an answer that asks again costs both.
- Rejected: today's way (a different answer is another ask); no interview (marked rows instead).
- Rests on: src/new/couch/start-wizard.tsx AskResult; BACKLOG 42's second part.

## 2026-11-17 · Any couch shares a game to the community once it has started, its rules only
- Decided by: the user (Round 2's question: "Any couch, once started")
- Why: a game that's been played is worth sharing; who played and how they did stay the couch's.
- Rejected: sharing from Start a game before it's played; only our made-for games for now.
- Rests on: docs/design-round/wizard-r2-spec.md section 9; BACKLOG 93.

## 2026-11-17 · A base's screen names its rows by the person's question: How you win, not Compete
- Decided by: Claude, default
- Why: the rows are questions a person asks (Who's playing, How long, How you win); "Compete" was the one verb among them. Round 1's taxonomy decision labels pieces by the person's question.
- Rejected: "Compete" (versions 2 to 7).
- Rests on: decisions.md 2026-11-17 "Start a game labels a game's pieces by the person's question".

## 2026-11-17 · Surprise me stays, as the gallery's last row beside Describe your game
- Decided by: Claude, default
- Why: Randomize is one of Create a game's two shortcuts (G4, live); the gallery's versions left it out without a decision.
- Rejected: dropping it; a button in the first view (it competes with the bases).
- Rests on: src/lib/game/game-spec/roll.js; memory randomize-a-game.

## 2026-11-17 · The gallery's structure is one data module that the screens render and the coverage table walks
- Decided by: Claude, default
- Why: a coverage table typed by hand drifts from the screens; one catalog (src/lib/game/start-gallery) names every change's controls and the engine values each sets, so the table proves each value by making that game and passing our check (209 of the 210 values the engine plays now; TVmaze's ratings left out on the user's no).
- Rejected: a hand-written table; a screen per base.
- Rests on: scripts/dev-test/gallery-coverage.js; docs/design-round/wizard-r2-coverage.md.

## 2026-11-18 · A base's draft is fitted to who's left, and every surface says the fitted number
- Decided by: Claude, default (found on the real Survivor 51: 10 still in for a couch of 4, so 3 each by turns doesn't fit and the engine refused Outlast and every all-yours draft)
- Why: the gallery hid Outlast, the most named base; roll.js's own Outlast already fits its picks to who's left (exclusiveFits). The square, the screen's sentence and what everyone does say "2" (PFD's check: the earliest surface states the fitted number, not a note on a later one).
- Rejected: leaving such bases off the season's gallery; making them shared silently; a note only on the base's screen.
- Rests on: src/lib/game/start-gallery fitCouch; docs/design-round/wizard-r2-pfd-eval.md L3.

## 2026-11-18 · Try it sits on the line that says what everyone does; the ready game is the collapsed community section's face
- Decided by: Claude, from Perception-First Design's requirements (R1, R5)
- Why: the preview has to be in a base's first view whatever else is there (a fitted note, a warning), and it is what you'd try; the ready game is one of the community's, so one block holds both (a chunk saved).
- Rejected: version 3's full-width Preview row under When moves lock (below the fold when the lock warns); the ready line and the community section as two blocks.
- Rests on: docs/design-round/wizard-r2-first-view.md; frames b1-outlast, g1-first.

## 2026-11-18 · A square's length is quiet when it's the season and a bone badge when it isn't; lengths are offered most wanted first
- Decided by: Claude, from PFD's gap and the user's U0 rule ("tonight, then the whole season, then a stage, then a span")
- Why: "Season" printed on forty squares hid the one-episode games the user wanted to see at a glance; the chosen length has to be in view without scrolling the chips.
- Rejected: the same word on every square (version 3); stage chips before the season.
- Rests on: docs/design-round/wizard-r2-first-view.md "The gap"; src/new/couch/gallery/model.ts lengthsOf.

## 2026-11-18 · Ask the couch first is a control beside who Start tells, and Describe's result ends on Start
- Decided by: Claude, from PFD's evaluation (L4)
- Why: for a choice made for others, asking is half the decision, so it gets a 44 px control, not an underlined phrase; the interview's point is a game ready in one turn.
- Rejected: version 3's link under Start; a result that only opens the game's screen.
- Rests on: docs/design-round/wizard-r2-pfd-eval.md.

## 2026-11-18 · A base written in Survivor's words reads in the season's nouns, and a Survivor-only sentence leaves on other shows
- Decided by: Claude, default (Round 2 only; each show's own words are the build's)
- Why: Below Deck 13 and The Challenge 42 read "castaways", "immunity" and "an idol" from words written for Survivor 51; the engine's own sentence for the season is a tap away (Every rule).
- Rejected: Survivor's words on every show; writing 56 bases' words per show by hand in this round.
- Rests on: frames bd2-base, c42-base; the plan's "A show's gallery builds each base from its own answerable moments and results" (B1).

## 2026-11-18 · Trivia's category is Bingo & trivia ("A card while it's on, a quiz after"), and Live calls moves to Predictions
- Decided by: the user's note ("Should Trivia really belong in 'play along?' ... Maybe its just the name of the category"), the name and the move Claude's
- Why: trivia is a quiz on the episode before, so "Play along · While it's on" misdescribed it; a category named for what's in it is found by name (someone looking for trivia reads "trivia"). Live calls is a guess about what happens, a sibling of The show's calls; a sport's live calls moved with it.
- Rejected: a broader name keeping all four ("Episode games", "Quick games": they say less and overlap Pools); moving Trivia alone to Predictions (a quiz on what happened isn't a guess about what will).
- Rests on: src/lib/game/start-gallery/bases.json (category `quiz`); frames n8-quiz, n9-predict (.ui-atlas/stories/wizard-r2-notes).

## 2026-11-18 · Any game can be saved with one heart beside Start; the section is Community and saved games
- Decided by: the user's note ("a way to favorite games so you can repeat it easily. Rename the 21 more ready games, into Community and Saved Games. Have an icon so its not so subtle of a button"); where the heart sits and what it keeps are Claude's
- Why: one place on every game's screen (left of Start, as a wishlist heart sits beside a buy button) keeps saving where the decision is; the square stays outlined and only the heart fills, so Start stays the one heavy fill. A saved game is its recipe (its base and rules, dates left out, the length it was saved with), so it opens on any season from the next episode; the toast says where it went. The section's row is an icon tile, its name and its count ("1 saved · 22 made for Survivor 51"), the gallery's one grammar for a row that opens; it stays open or closed as the person left it.
- Rejected: a heart in the sheet's header (the shared sheet); a Save button on the Start bar's second row (crowded at 390); opening the section by itself when there are saves (Round 2's first view).
- Rests on: src/new/couch/gallery/saved.ts, parts.tsx SaveHeart; frames n1 to n11.

## 2026-11-18 · A ready game's heart is its save: likes and saves are one count
- Decided by: Claude, default (the one most likely to be overturned)
- Why: a like that kept the game nowhere did nothing for the person tapping it; one heart, one meaning ("I want this one again"), and the count says how many saved it.
- Rejected: a separate like and save on every ready game (two controls, two counts).
- Rests on: frames n6-list, n7-cgame.

## 2026-11-18 · A saved game is a snapshot; changing it and tapping the heart saves another
- Decided by: Claude, default (TEMP: this browser's localStorage until the build keeps saves on the account)
- Why: the simplest rule that never loses a saved game; "Save changes" to one in place is the build's question.
- Rejected: updating the saved game in place silently.
- Rests on: src/new/couch/gallery/saved.ts keyOf.

## 2026-11-18 · A game's words take its own draft size
- Decided by: Claude (found on the saved Outlast: 2 each reopened saying "picking three")
- Why: the words came from the base and its fitted note, so a size changed by a control, or a saved game, read the base's number; now they read the game's (sizeFit), and the fitted note shows only while the fitted size stands.
- Rejected: storing the fitted note with each saved game.
- Rests on: src/new/couch/gallery/model.ts sizeFit; frames n3-heart, n11-repeat.

## 2026-11-18 · The bold pass is built beside Round 2, behind its own switch, to keep or revert
- Decided by: the user ("At the end i can tell you if this pass is something we should carry over or revert back"); the way is Claude's
- Why: both can be tried in the app on the same seasons (`?start=gallery` and `?start=bold`), and reverting is deleting `src/new/couch/gallery-bold/` and its switch line; Round 2's files were snapshotted (.ui-atlas/snapshots/gallery-r2-notes-2026-11-18/).
- Rejected: editing Round 2 in place (no side-by-side; a revert needs the snapshot).
- Rests on: docs/design-round/wizard-r2b-spec.md.

## 2026-11-18 · Each category leads with its best-known game drawn with the season's own people and moments
- Decided by: Claude, from Intent's spec and PFD's R2 and R4 (the user's "bold, has character & soul")
- Why: a game is recognised by what playing it looks like before its name is read; the faces still in (as far as you've seen: the Cast tab's read), the next episode's real questions, a bingo card of the season's own moments, the couch paired off or two of them masked, one worked bet, the season in its stages. One composition per tile keeps the first view at five chunks.
- Rejected: faces on every square (busy); decorative art or slogans (the 2026-11-12 direction: expressive data, not decoration).
- Rests on: src/new/couch/gallery-bold/leads.tsx; frames g1-first, y1 to y7.

## 2026-11-18 · A game's screen opens as its own page will look, and changes by goal come back (Make it…)
- Decided by: Claude; the ladders are the user's settled U0 quick changes (2026-11-08)
- Why: the title card (its name over the show's art) is the first impression of the game once started; More competitive, More casual and Different scoring name their next step before the tap and undo on the toast. They repeat the rules' changes by goal, as the user allowed ("it's okay to repeat yourself in the UI").
- Rejected: Round 2's Popular changes (unnamed as steps); hiding half the rules under More changes (every rule is now a line, its value first).
- Rests on: src/new/couch/gallery-bold/ladders.ts, parts.tsx TitleCard, MakeIt, RuleLine; frames y8 to y11, y14.

## 2026-11-18 · Every base carries what fans call it, sits on every shelf they'd look on, and one name means one thing
- Decided by: Claude, from the user's "ensure all game types are possible and intuitive to create" and the writer spike's collisions
- Why: "eliminator", "best ball", "props" find their game; Survival pool sits in Just you too, Bingo in Party, Beat the bot in Predictions; Prop sheet is Prop bets, Parlay ticket is Parlay (the change's own word), A new sheet each episode is A new card each episode.
- Rejected: renaming in the shared catalog now (Round 2 stays as it was for the comparison; the names move into the catalog if the pass is kept).
- Rests on: src/new/couch/gallery-bold/known.ts; frame y13-aka.

## 2026-11-18 · Your own moments on every game's screen, shows and sports alike
- Decided by: the user ("i do want sports to include custom moments... fan ran on field, or overturned ABS calls"); the screen is Claude's
- Why: the results (a show's research, ESPN's box score) miss the oddities fans love; a moment in a few words, its points, and who settles it (the couch, whoever sees it taps it and the others confirm, or research for what recaps report), with each world's own suggestions.
- Rejected: custom moments for shows only; a separate sports screen for them.
- Rests on: src/new/couch/gallery-bold/own-moments.tsx; frame y12-own. The engine step (a couch-settled moment in a sport's game) is the plan's.

## 2026-11-18 · A sport's Start a game is the same gallery and screens as a show's
- Decided by: the user ("the sport create a game should at least feel and navigate just like the show even if its technincally different")
- Why: one way to make a game, learned once; the sport's own games, words and character come through the same parts (a sport adapter, not a separate design).
- Rejected: today's separate sport sheet as the sports path.
- Rests on: docs/design-round/wizard-r2b-spec.md §4.

## 2026-11-18 · The bold pass's check (PFD 62/100, Impeccable 26/40), fixed in one batch
- Decided by: Claude, from both checks' findings (docs/design-round/wizard-r2b-pfd-eval.md, wizard-r2b-critique.md)
- Why: the lock's cost moves to the Start bar (it had slipped below the fold); sports carry the teams' marks and speak sports; a team's page shows every game type, the ones for another page dashed with where; Make it… steps between a sport's own game types; focus rings; no invented counts; one surface for lead tiles and squares.
- Rejected: hiding a sport's season-long games on a team's page (a fan looking for fantasy football found nothing).
- Rests on: frames in .ui-atlas/stories/wizard-r2b/after; the story https://claude.ai/artifact/7xMs5C3w67EL9c9yXD9ZBF.

## 2026-11-18 · A made-for game's heart shows only your own save until couches share
- Decided by: Claude, from both checks (the counts were made up)
- Why: an invented number is a false signal; the one-heart rule stands (a ready game's heart is its save), and the count comes back with the community.
- Rejected: keeping made-up counts with a footnote.
- Rests on: the earlier entry "A ready game's heart is its save" (its count part is paused).

## 2026-11-18 · Starting a game is three named steps, and every view says its step and its job
- Decided by: the user ("make sure each step thru the Create a Game process is clear to the user so they know what part of the game create they are at"); the three steps and the words are Claude's
- Why: Choose a game, Set it up, Start, as a step line in every view's head (DESIGN.md's progress segments in chyron-line); each view headed by its question or job, with a first line saying what it's for.
- Rejected: a separate screen per decision (more taps for someone driving by; the one setup screen stays); section chips on the setup screen (busy).
- Rests on: docs/design-round/wizard-r2c-steps.md; the check docs/design-round/wizard-r2c-check.md (PFD 68/100, Impeccable 29/40).

## 2026-11-18 · Each decision is a question, its answer, and its options as cards; chosen is the flow's white plate everywhere
- Decided by: Claude, from PFD's R2 and R3 and DESIGN.md's full-screen flow
- Why: How long was a 15 px label over form boxes and a chip row cut off at the edge; now "How long?" at section size, a season timeline with the stretch as one band, and every length as a card; When do moves lock shows where the couch is and each way as a card naming who it would cost (choosing the card is the fix, no separate screen).
- Rejected: Round 2's chips; the bone fill for chosen in some places and a plate in others.
- Rests on: src/new/couch/gallery-bold/parts.tsx StepLine, QuestionHead, OptionCard, Timeline.

## 2026-11-18 · The bold pass and Round 2c are the direction; the build comes next
- Decided by: the user ("i think i agree with the direct and ready to start")
- Why: the gallery's lead tiles, a game's own page, Make it…, sports through the same screens, and the three named steps.
- Rejected: reverting to Round 2's gallery (kept as `?start=gallery` only until the build replaces both).
- Rests on: the stories https://claude.ai/artifact/7xMs5C3w67EL9c9yXD9ZBF and https://claude.ai/artifact/RwNsSV5pJz8Q7FuDFvTDUt.

## 2026-11-18 · The practice couch is hidden until computer players play every game
- Decided by: the user ("that was a misinterpretation of what i actually wanted: the ability to play any game against a bot and/or add bots to a game so you can have real players and bots. not saying we should delete that outright, but maybe hide it for now")
- Why: what they want is computer players in every kind of game, alone or beside real people (the plan's E1); today they play drafts and survival pools only (src/lib/game/computer-players.ts), and the practice couch was a narrow stand-in. `PRACTICE_COUCH = false` in src/new/show/solo.tsx hides its entry points (a show's Games tab, the hub's Play on your own); the code stays, and practice games already started still show in their owners' lists.
- Rejected: deleting the feature.
- Rests on: docs/PLAN-start-a-game-redo.md E1.

## 2026-11-18 · How moves lock is two plain cards on every game: Together, or At your own pace
- Decided by: the user ("Always two plain cards", after "if im still confused im CERTAIN people like joanna would be confused" about the three ways); the cards' words are Claude's
- Why: the three ways were named by their mechanism (When you've watched it, When the next one airs, At airtime). The two cards say what the couch does: Together, everyone's move for each episode locks when it airs, and whoever is behind is named with what it costs them; At your own pace, your move locks when you start watching, nobody is cut off, and the standings sit at different episodes for different people. A draft where each castaway is one person's adds that the draft is together first and no one new can join once it starts. The Start bar and Ready to start use the same two names.
- Rejected: asking only when someone is behind (the recommendation; it hid the choice from a couch that's caught up); always at your own pace; keeping "at airtime" in Start a game (a game the engine would start strict starts Together; the engine's strict pace stays for games that use it); a Recommended tag.
- Rests on: src/new/couch/gallery-bold/bold-sheet.tsx PLAIN_LOCK; the story https://claude.ai/artifact/RwNsSV5pJz8Q7FuDFvTDUt (version 2, its first section).

## 2026-11-18 · The card that starts chosen stays as it was: Together for a draft of each person's own castaways, at your own pace for every other game
- Decided by: Claude, default (the user's earlier call for drafts, BACKLOG 68; the user found the question about it confusing as worded and answered the cards instead)
- Why: a draft of exclusive teams has to be together at least once, and Together keeps its standings in step; everything else waits for each person by default. Whoever Together would cost is named on its card and in the Start bar, with At your own pace one tap away.
- Rejected: starting every draft at your own pace once someone is two behind ("follow the couch"), not chosen while the question was unclear.
- Rests on: src/new/couch/gallery/model.ts lockOf (runs.exclusive, runs.recommended).

## 2026-11-18 · The game preview is proved first, then A or B is picked; the couch's real names play beside you
- Decided by: the user ("Prove it first, then pick"; "My couch's names")
- Why: P0, a development-only screenshot story of a Survivor 51 Fantasy league on the real screens with made-up results, shows the shape before any product work; a preview with the couch's own names is the game you'd actually play with them, their moves made up by the engine.
- Rejected: committing to A (a preview database) or B (routes split into load and build) before seeing the proof; computer players in every seat.
- Rests on: docs/PLAN-game-preview.md.

## 2026-11-18 · Your own moments in a draft: about a player, whoever has that player scores; about the game, a yes or no call everyone answers
- Decided by: the user ("Player's owner, else a call")
- Why: a batter's overturned call belongs to the batter, so the moment scores whoever drafted that batter; a fan on the field belongs to nobody's player, so it becomes a call answered before the episode or game, and right calls score.
- Rejected: player moments only in drafts; everyone on the couch scoring it; a side tally beside the standings.
- Rests on: docs/PLAN-start-a-game-redo.md E8.

## 2026-11-18 · The game's title card comes back on the started game's page
- Decided by: the user ("Bring it back on the game page")
- Why: the setup screen opens on the game's name over the show's art, and the game page opening the same way makes making a game and playing it feel continuous.
- Rejected: keeping the title card on the setup screen only.
- Rests on: docs/PLAN-start-a-game-redo.md B1.

## 2026-11-18 · The local game writer is built for a remote server production can call, sized like a free VM
- Decided by: the user ("i want this ability to parse plain language into a game to be able to eventually be run on a remote server so it can work directly on prod. if that means setting up something locally first, so be it. but remember the free servers/vm will be much lower spec than my laptop 4090")
- Why: production can't depend on a PC that sleeps; a model is chosen by its accuracy and its speed on a few CPU cores, and the 4090 only trains and tests it. W4 may install a runtime and download two or three small models on the PC.
- Rejected: serving from the PC; free hosted model APIs (rate limits, training on what's sent).
- Rests on: docs/PLAN-local-game-writer.md W4, W5.

## 2026-11-18 · Typed games stay in AI access's kind C split, even once the writer is instant
- Decided by: the user ("Yes, keep the direction")
- Why: the 2026-11-08 direction stands: free with a short ad, or paid and fast; how the split looks when the answer takes a second is W6's to design.
- Rejected: making typed games free once they're instant (the recommendation); deciding later.
- Rests on: docs/PLAN-local-game-writer.md; docs/PLAN-ai-access.md.

## 2026-11-18 · B1: what doesn't play yet is held back in Start a game, each behind a named flag
- Decided by: Claude, from the plan's rule ("Whatever a piece lacks to be played is built before that piece reaches people")
- Why: Try it (no preview yet: the preview lane's P0), Ask the couch first (no such post exists), your own moments (E8) and a season's suggested moments (E5) were drawn and approved in the bold pass but make nothing real; shown, they'd promise what Start can't deliver. `src/new/couch/gallery-bold/flags.ts` names each with the step that turns it on.
- Rejected: shipping them as they were (a preview that previews nothing, a post nobody receives); deleting them (the design is approved).
- Rests on: docs/PLAN-start-a-game-redo.md B1 chunk 2.

## 2026-11-18 · B1: Start opens the game's own page; a ready game and our AI's open Ready to start first
- Decided by: Claude, from the plan ("The game page opens on the game's title card, as its setup screen does")
- Why: a game's screen already is the setup, so its Start starts (Undo on the toast, as before); a game chosen with one tap from the gallery (the ready game, Describe's Start it) hasn't been seen yet, so Ready to start shows it with its own Start bar.
- Rejected: Start always landing on the Games tab (today's wizard); starting the ready game on its first tap.
- Rests on: gallery-bold/bold-sheet.tsx startGame; check-start-a-game.js.

## 2026-11-18 · B1: Run it back reopens the old game on its own screen; a team's Next game opens every game on that one game
- Decided by: Claude
- Why: Run it back is "the same game again", so its rules come back as a game you can still change (`againSpec`), on the next stretch; from a team, what was picked on its sheet (the next game, a rival, a run) becomes the season added and the length every game opens on.
- Rejected: Run it back starting at once with no screen; a team's games opening on the whole season whatever was picked.
- Rests on: start-spec.ts wizardOptions againSpec; sports/start-handoff.tsx.

## 2026-11-18 · B1: the tour's practice opens on the Prediction sheet's screen, one path, Start shakes
- Decided by: Claude, from the tour's own step ("Make a Prediction Sheet") and the user's earlier asks for the practice (2026-11-01: one path; "scroll down then shake Start it")
- Why: the practice is about how a game starts, not choosing among fifty; Back still shows the whole gallery.
- Rejected: the practice on the whole gallery; keeping the old list for the tour alone.
- Rests on: check-new-tour.js (passing).

## 2026-11-18 · B1: a question's settings open under it, and a game of questions shows its other ways to ask
- Decided by: Claude, found by the coverage drive (wizard-coverage.js): eleven question settings and the new card each episode had no way to tap there in the bold pass
- Why: the same grammar as a change (tap it, its controls open under it); "More ways to ask" holds the play row's changes a questions game's headline row skipped.
- Rejected: leaving those values reachable only through Describe.
- Rests on: gallery-bold/bold-sheet.tsx QuestionsBody, QuestionsMore.

## 2026-11-18 · B1: a base carries to every show by the show's own moments
- Decided by: Claude, the plan's noticed item ("a base checked on Survivor 51 doesn't carry to every show")
- Why: a question about a moment the show doesn't have (Survivor's immunity on The Traitors) leaves the base, with a ticket's legs that pointed at it; The Traitors 5 and The Challenge 42 each gain playable bases (the Prediction sheet among them).
- Rejected: writing each base per show by hand.
- Rests on: src/lib/game/start-gallery/index.js fitMoments.

## 2026-11-18 · B1: the game page's title card is the game's identity, never its news, and gives way before the move
- Decided by: the user's call ("Bring it back on the game page"); the shape from Intent's spec and PFD's requirements (docs/design-round/b1-title-card-spec.md, -first-view.md); the defaults on their three open questions are Claude's, offered to the user in the story
- Why: the setup screen's card (the game's own name in condensed caps over the show's art) opens the started game's page, so making and playing read as one; a kicker (the show and season), the name stepping 48, 40, 34 px by measured lines, and the engine's plain sentence while nothing has scored for you yet. It shows no state, so it can't spoil; the week block keeps the news and the move stays above the fold (measured: a due move ends by 423 px at 390 × 844).
- Rejected: the 64 px title the page had before step 2 (a quarter of the first view); the type's name ("Weekly Lineup") over the game's own ("Fantasy league").
- Rests on: src/new/show/game-title.tsx; scripts/dev-test/story-game-title.js.

## 2026-11-18 · The title card's art is in colour on both screens; the sentence stays until something scores; the name shows once
- Decided by: the user ("1. color. 2: your call. 3: your call."), on the story https://claude.ai/artifact/XR92umAKtd2gSFt1H7Grtd; 2 and 3 Claude's, keeping what was built
- Why: colour was the user's call for the game page (2026-11-08), so the setup card now matches it and the greyscale switch is gone. The sentence until the game has scored for you: each person meets the game once (for the couch's others it is the introduction), then the card is lean and the week block is higher on every later visit. The name once: the card names the game in the first view, and the bar that stays takes the name only after the card scrolls away, so the name never shows twice (PFD's R1).
- Rejected: greyscale on both (the setup card's first drawing); the sentence on every visit (a line above the week in every situation); the name in the bar always.
- Rests on: src/new/ui/title-card.ts, show/game-title.tsx; DESIGN.md's Title card and Show Art.

## 2026-11-18 · Round 3: the Games tab holds what's on, by episode; finished games go to an archive with your record
- Decided by: Claude, through the three skills in order (Intent's spec, PFD's first view, Impeccable's shape and build), one check (PFD evaluate 75; Impeccable critique 25/40 from a reviewer that saw neither PFD's findings nor the session's reasoning, with the detector), one batch, one confirming look; built behind ?games=r3 (TEMP-UI) for the user's review
- Why: on a season of three one-episode games an episode, the tab was 63 rows and 18,168 px (26,241 at 30 episodes), the next episode's games at row 18 between finished ones; one game per episode is a chunk of three, and the past is a different question (how am I doing) from the present (what do I play next).
- What: a block per episode ahead of your mark holding its one-episode games as night rows (who's in as faces, you outlined, your move's state, Answer), an aired episode waiting only on your reveal folded to a line; the season's games as step 6's rows under Running; the newest finished episode's results (one result row: the winners' faces, "Jordan won", "Tied: you and Riley", "All 4 tied", "Nobody scored"; your place, teal for a first) closed by the door to the archive with your record's line; Starting later. The archive (pushed over the tab): firsts of played (alone · shared), each opponent as one split bar on one scale (you ahead · level · them ahead, each count in its part), kind chips with each kind's firsts, then each episode's results with its air date, 20 games a page ending on a whole episode, the next page's episodes named on its button. A game's kind is its own name without an episode it was named for (spans.ts kindOf), not the engine's type. Tonight: a mini per season game, then the newest episode's results and the next episode's games one line each. The reveal: one beat for the one-episode games that ended that night (12 beats to 10 on the busy fixture). A finished one-episode game's page: the result in words, no strip or grid of one column.
- Rejected: a row per finished game at any weight (the before); a leaderboard on a game before its episode ("—", four "–" rows); This week as its own block (folded into the next episode's block as one line); a beat per game in the reveal; the engine's type as a game's label (a pot, a majority and a sheet all read "Prediction Sheet").
- Rests on: docs/design-round/round3-short-games-spec.md, -first-view.md, -shape.md, -pfd-eval.md, -critique.md; scripts/dev-test/story-short-games.js; short-games-fixture.js `open` and `bots`.

## 2026-11-18 · Words fixed everywhere on the way: a tie is never "in front", one point is "1 pt"
- Decided by: Claude (found by Round 3's frames and its critique)
- Why: "Tied 1st of 4 · 1 pts · in front" said a tie led and misspelt the unit; both are words, not design.
- Rests on: this-week.ts (the standing card), game-sheets.tsx totalWords.

## 2026-11-18 · Round 3 approved; the season games keep their moves in their own rows
- Decided by: the user ("I'll go with you recommendation. I'm liking the mock ups you made. Continue here"), on the story https://claude.ai/artifact/LMc46gkHTVcWgWCKCmPMT2
- Why: a move is said once, in its game's row; the strip at the top gathers every move for the episode in one tap.
- Rejected: the critique's one-line rows for the season games' moves inside the next episode's block (the move said twice).
- Rests on: docs/design-round/round3-short-games-critique.md (finding 2); the story's Open section.

## 2026-11-18 · B3: Round 3 is everyone's; the space reads the games that are on; Again is Run it back on the next episode
- Decided by: Claude, building the approved design (the user: "Continue here")
- Why: the switch only existed for review. A season of short games read whole on every visit is the slowness E2 measured; the archive holds the rest.
- What: no ?games=r3; the space's games read asks running=1, which leaves out a finished game with an end of its own (season-long games and stages stay, over or not: Tonight's own-pace plate, a game's stages and Run it back on the next season read them); a finished game's page reads that game alone (?only=). Again, in the results (one button a kind not already on again) and on a finished game's page, opens Start a game on the game's screen at the next episode still to come. Bingo, calls, trivia and polls fold into the next-to-air block, or stand alone when nothing airs next.
- Rejected: keeping step 6's every-game list for anyone; Run it back on a span read from the full games read (it reads finished games the running read no longer carries).
- Rests on: docs/PLAN-start-a-game-redo.md B3; scripts/dev-test/check-whats-on.js; the story's version 2, https://claude.ai/artifact/LMc46gkHTVcWgWCKCmPMT2.

## 2026-11-18 · A team's one-game games live on the team's season; a one-episode game's clashing name says its episode
- Decided by: the user ("I want your recs to the question you ask. Then continue"), taking Claude's recommendation
- Why: a show's short games add up because they share a season; one season per sports game meant a team's daily games never shared a Games tab, an archive or a record. A counter ("Predictions 2") would split one kind in the archive's chips.
- What: Play the next game (one game, from a team) starts on the team's season, that game only; a run, a rival's meetings and the whole season are unchanged; a game the team's season can't hold keeps its matchup. A one-episode game whose name is taken is named by its episode ("Predictions · Game 2").
- Rejected: a whole league's season for one team's games (too broad for a couch following one team); one season per game (today's: no archive or record for a sport).
- Rests on: src/lib/server/sports/start.ts teamSeasonFor; src/lib/server/start-spec.ts; check-sports-couch.js; story-sport-daily.js.

## 2026-11-19 · Round 4: Game settings is a list; each game's settings are its own page, in Start a game's grammar
- Decided by: Claude, through the three skills in order (Intent's spec, PFD's first view, Impeccable's shape and build), one check (PFD evaluate 79; Impeccable critique 27/40 from a reviewer that saw neither PFD's findings nor the session's reasoning), one batch, one confirming look; built behind ?settings=r4 (TEMP-UI) for the user's review
- Why: the page stacked every control of every game (3,385 px for three games, past 65,000 px on a season of short games), spoke of how moves lock in the engine's words rather than Start a game's, and had no way in from the game.
- What: a row per game you run (its type, when this episode's lock falls, how moves lock, who joins), a night's and finished games folded; each game's settings a page pushed over the game (its ⋯ menu) or the list: the title card, this episode's lock with its action in words, the rules as value-first lines opened one at a time (a fixed one with its reason), How moves lock as Together or At your own pace with Together's late moves, Archive or delete named for the game. A Game admin reads it with one notice and the lock live.
- Rejected: every game's settings stacked (today's); Start a game's yellow chosen ring (the chyron stays for what's due); a padlock for fixed rules (it's this episode's lock's mark); the AUTO switch (it named the mode, not the action).
- Rests on: docs/design-round/round4-game-settings-spec.md, -first-view.md, -shape.md, -pfd-eval.md, -critique.md; scripts/dev-test/story-game-settings.js.

## 2026-11-19 · Round 4 approved and built (B4): a Game admin keeps the page; Archive all on the Finished fold; who's playing stays on Members
- Decided by: the user ("I'll take you recs, then continue here"), taking Claude's three recommendations on Round 4's story
- Why: a Game admin's one job (the lock) lives on the game's own page, read only otherwise; a season of short games leaves dozens finished, one tap clears them with one Undo; Members already removes people, and a second place would drift.
- Rejected: the lock alone on the game page for a Game admin; archiving finished games one at a time only; a players list in each game's settings.
- Rests on: https://claude.ai/artifact/WMc3vd96GAJwaZTHLQKevh; docs/PLAN-start-a-game-redo.md B4.

## 2026-11-19 · A one-episode game always says its episode in its name
- Decided by: Claude (the code review of the team-season change)
- Why: the first of a kind kept a bare name while the next said "· Game 5", so the archive mixed both and the first row never said which night it was.
- What: "Prediction sheet · Episode 20", "Predictions · Game 3" from either start path; a typed name is kept, the episode added only when the couch already uses it; held to 60 characters with the suffix whole.
- Rejected: the episode only on a clash (the first bare); a counter ("Predictions 2").
- Rests on: src/lib/server/start-game.ts gameName; src/lib/game/spans.ts kindOf.

## 2026-11-19 · Round 5 (B2): each play piece made in Your moves, counted on a person's sheet, what's left said where it's made
- Decided by: Claude, through the three skills in order (Intent's spec, PFD's first view, Impeccable's shape and build) and one check (PFD evaluate and an isolated Impeccable critique), for the user's review
- Why: seven pieces the wizard can make (a captain, a pool's second pick, group slots, an auction, beat the bot, a cut, a pool's lives) were named on a game's page and couldn't be made there or never showed what they did (the explorer plan's Designs needed 10, 21, 24, 26, 27, 28, 30).
- What: a Captain row under a lineup's starters; a pick sheet's two places; a lineup's slot rows with the groups on offer opened in place; prices on a team; the bot's call under each settled answer and Against the bot under the grid; a knocked-out person's finish in the strip with no move; the pool's night marks on the grid with a key, and what's left above the pick.
- Rejected: a captain named by a second tap on a tile (a tile tap already starts or benches); a second pick as a second tap on the faces; a section of its own per piece on a person's sheet (each piece's row joins the week's list).
- Rests on: docs/design-round/round5-play-pieces-spec.md, -first-view.md, -shape.md, -pfd-eval.md, -critique.md; scripts/dev-test/play-pieces-fixture.js, story-play-pieces.js, check-play-pieces.js.

## 2026-11-19 · Nobody is named captain for you: the captain carries with the lineup, and a benched captain leaves none
- Decided by: Claude (default), while the user hasn't answered Round 5's open question
- Why: the rule says "name nobody and your last captain keeps it, while they're starting"; naming one for you would be a move nobody made.
- Rejected: the top-scoring starter named automatically when there's none.
- Rests on: src/lib/game/game-spec/describe.js (the captain's rule); docs/design-round/round5-play-pieces-spec.md, Open questions.

## 2026-11-19 · Against the bot counts three outcomes: beat it, level (both right, nobody scores), it won
- Decided by: Claude, on both of Round 5's checks (PFD V-L4-001, the critique's finding 2), overturning its own default (beaten as the engine counted it, matching included)
- Why: a window you and the bot both got right was counted as the bot beating you, so the line disagreed with your sheet ("The bot said Cameron too, so it doesn't score").
- What: the server's bot line (answer-points.ts botLine) and the explorer runtime's copy count `level` apart from `beaten`; the block says each in words.
- Rejected: keeping beaten as it was and explaining the tie in words.
- Rests on: docs/design-round/round5-play-pieces-pfd-eval.md, -critique.md; tests/beat-bot.test.js.

## 2026-11-19 · A pool's second pick takes its own tap; a tap after the pick still changes the pick
- Decided by: Claude, on the critique's finding 4 (PFD's R4: the same gesture never does two things)
- Why: the sheet moved the next tap to the second place by itself, so changing your mind made a second pick, which can end a streak and use a castaway up.
- Rejected: the next tap filling the second on its own.
- Rests on: docs/design-round/round5-play-pieces-critique.md.

## 2026-11-19 · Someone knocked out of a draft has no lineup or pick offered (BACKLOG 47), for everyone at once
- Decided by: Claude
- Why: the server refuses the move, so offering it was a bug; the view's no-move and the strip's finish aren't behind Round 5's switch.
- Rests on: src/lib/game/game-view.ts lineupOf, pickOf; src/lib/game/game-page/model.ts stripOf.

## 2026-11-19 · Round 5 approved and built (B2): no captain named for you; a second pick its own tap; out keeps the finish; held groups show
- Decided by: the user ("ill take your recs"), taking Claude's four recommendations on Round 5's story
- Why: naming a captain for you would be a move nobody made; a tap that quietly becomes a second pick can end a streak; a knocked-out person's game is the finish and what they still watch; an exclusive game's held group refused after you've chosen is worse than shown before the lock.
- Rejected: the top starter named captain automatically; the next face tap filling the second pick; a knocked-out person keeping side bets; held groups hidden until the lock.
- Rests on: https://claude.ai/artifact/YFe6VFPpA4vDAU7tn95zdj; docs/PLAN-start-a-game-redo.md B2.

## 2026-11-19 · A parlay on a split pot multiplies your share (E3, tracker row p25)
- Decided by: the user, taking Claude's recommendation
- Why: the pot is everyone's; a parlay rewards what you got from it, so the others' shares stay as they were.
- Rejected: your call counted twice before the split (it grows your slice of a pot everyone else shares too).
- Rests on: src/lib/game/game-spec/schema.js parlayProblems; tests/parlay-legs.test.js.

## 2026-11-19 · Every Outlast counts boots from its own start, a game of its own's too, applied to existing games (E3, BACKLOG 62)
- Decided by: the user ("Count from its own start", then "Apply to every game" when shown the one existing league it moves)
- Why: a mid-season Outlast is a separate game; everyone starts level instead of with the boots before it as a head start.
- What: one league on the production copy (a Survivor 51 Outlast from Episode 2) shows each seat 3 fewer points, the order unchanged.
- Rejected: new games only (a migration marking existing ones to keep counting the whole season).
- Rests on: src/lib/game/state-logic.js EliminationOrderScoringStrategy.baseOf; tests/stages.test.js; scripts/dev-test/compare-totals.js --db.

## 2026-11-19 · C8 (2-on-1 head to head): a tie for all three; wins then points; no playoffs; four or five play the round robin; who's alone first drawn at random; the pair averaged
- Decided by: the user, answering C8's seven questions (six recommendations taken; "who's alone first" drawn at random instead of the join order)
- Why: the same rules as head to head where they fit; a random first turn so no one is alone first just for joining first.
- Rejected: the one alone or the pair taking a tie; points first; a final between the top two; two on two or one against the rest for four or five; the join order; the pair's lower or higher score.
- Rests on: docs/PLAN-start-a-game-gpt.md C8; docs/PLAN-start-a-game-redo.md E3.

## 2026-11-18 · In the late window the strip says the moves are open: "Before you watch it" when something's missing, "All set for Ep 9 · Change it before you watch" when it's all in
- Decided by: Claude (default, until the user reviews the story)
- Why: the live and own paces keep a move open until you watch; the strip said "Locked for Ep 9" through the airing (strip.tsx returned the locked state before reading the moves), and "Lock when it airs" after it. "Before you watch" is the user's own words for the window ("edit my lineup before watching") and carries the honour rule in the sentence.
- Rejected: "Open until you watch" (a state without the rule); "Still open" (says nothing about until when); keeping "Locked" with an unlocked sheet behind it.
- Rests on: docs/design-round/strip-night-spec.md; docs/PLAN-own-pace-games.md "Pace is the game's setting".

## 2026-11-18 · "Scores stay hidden until you reveal" leaves the strip; a strict or hand-locked episode's strip shows who you've got instead
- Decided by: Claude (default)
- Why: during the airing no scores exist, and once they do the progress control's Seen Ep 9? / Reveal Ep 9 says what's waiting (each fact once); who you started is the question people bring to a locked episode.
- Rejected: keeping the reassurance line.
- Rests on: docs/design-round/strip-night-spec.md, "Left out".

## 2026-11-18 · The honour note's "I've watched it" shows only once the episode's results are in
- Decided by: Claude (default)
- Why: before results the reveal it opens has nothing to show (a dead end); the words ("Watching now, or seen it already? Leave it as it is") carry the rule until then, and once results are in the progress control's Seen Ep 9? is the same way out.
- Rejected: a self-lock behind it (a new rule).
- Rests on: docs/design-round/strip-night-spec.md, "Your moves, opened in the window"; src/new/show/reveal.tsx Broadcast.

## 2026-11-18 · Nobody watching live may read the late window as theirs
- Decided by: the user ("We also don't want someone who's watching live to be mistaken that they can make moves because that would be cheating")
- Why: during the airing most people opening the app are watching it; a strip saying "Change it before you watch" over an open lineup reads to someone mid-episode as permission.
- Rejected: words alone as the guard (the round's first draft).
- Rests on: docs/design-round/strip-night-spec.md, "Watching live isn't 'before you watch'".

## 2026-11-18 · In the window Your moves asks "Have you started watching Ep 9?" before it opens the moves; I'm watching locks them
- Decided by: Claude (default, until the user reviews the story)
- Why: the user's rule above needs the honour system at the moment of change, as a deliberate answer, not a line to miss; Not yet keeps the window for whoever hasn't started; I'm watching (and starting Watch along) settles it for whoever has. The words move from the episode to the moment: "Locks when you start watching", "Before you start watching".
- Rejected: closing the window for everyone at airtime (takes the late window from people who watch later, the reason it exists); inferring watching from bingo ticks or chat during the airing (a surprise lock from a signal the person didn't mean); a confirm only on Save (the moves would already look open).
- Rests on: docs/design-round/strip-night-spec.md; the engine step (a seat's own lock for an episode) is planned there, simulated in the story.

## 2026-11-18 · Look C for the episode-night strip, with a Lock in button in its first row
- Decided by: the user ("I honestly disagree, C i think is best because it give you not only a way in to set each missing or desired-edit per game but it also helps the 'at a glance' who do i have set question. Maybe in that first row on the right side of the banner theres a Lock In button to essentially say, 'I made my picks, Im about to watch'")
- Why: a row a game is both the way in to each move and the answer to "who do I have"; Lock in turns the honour system into one deliberate action where the moves are.
- Rejected: B, the checks' pick (faces on the strip, one tap to the sheet); its first-view saving is kept by collapsing C to B's strip once you've locked in.
- Rests on: docs/design-round/strip-night-check.md (C's costs: the first view, a second shape on other tabs, truncation; the refinement answers each).

## 2026-11-18 · The Games tab shows who you've got at a glance, as face plates
- Decided by: the user ("I feel like our discussion exposes that we have no at a glance view. Which could certainly be added in the games tab. For instance we mention Thien but never show her face plate. We don't see our lineup here either.")
- Why: each game's card named the move ("Your Episode 9 pick: Thien", "Your Episode 9 lineup") without the people in it; the card is where a game is read at a glance, all week.
- Rejected: words only (today); the 28 x 36 tiles of the older move card (too small to know a face).

## 2026-11-18 · The Games tab's plates are the pool sheet's face plates, four to a row, the bench and a pick's stake in the last cells
- Decided by: Claude (default, until the user reviews the story)
- Why: the pool sheet's plate (a white caption plate, the face, the first name in condensed caps) is the app's own "face plate", so a pick looks the same where it's made and where it's read; a lineup's starters carry their points, its bench sits beside them in words; a pick's empty cells say what it puts on the line ("Streak 4 → 5 if Cristian survives"), the sweat's number beside the decision; an empty place is dashed, as in the sheets. The whole move opens Your moves, as its line did.
- Rejected: a plate opening the castaway's sheet (Product Principle 12 would have it; a second target inside the move, left for the build); the lineup sheet's dark photo tiles (a sheet for choosing, not reading).
- Rests on: docs/design-round/strip-night-spec.md, "At a glance on the Games tab".

## 2026-11-18 · Each game type has its own glance, and nothing grows past a row until asked
- Decided by: the user ("different game types should have different at a glance views (for situations where an in-table at a glance isn't possible, we could consider a collapsible/expandable section or a quick pop up)"; "the UI should consider a large starting lineup")
- Why: a lineup, a pick, a claim and a team are different objects; a sport's nine starters can't sit in a card the way a show's three do.

## 2026-11-18 · One row of four, gaps first, "+N" opens the rest in place; an empty big lineup is one dashed line naming its slots
- Decided by: Claude (default, until the user reviews the story)
- Why: a card stays a glance at any lineup size; what's missing never hides behind "+N"; opening in place keeps you on the Games tab (a pop-up is kept for a glance that isn't faces: a prediction sheet's answers, a bingo card, which open their own sheets); nine empty boxes say less than "9 open · QB, WR, WR, RB, RB, TE, W/R/T, K, DEF". Plates are tagged by slot where the game has slots and open the castaway's or athlete's sheet (Product Principle 12); the move's words open Your moves.
- Rejected: wrapping every starter into rows (a nine-man lineup is three rows on every visit); a pop-up for the faces (a second layer to see who you've got); hiding gaps behind "+N".
- Rests on: docs/design-round/strip-night-spec.md, "At a glance on the Games tab".

## 2026-11-18 · However many games are going: Tonight's plate holds three rows, a game card's glance is one row
- Decided by: the user ("We want to keep the vertical real estate in check. Because who's to know how many games could be going on in a given moment"); the shapes below by Claude (default, until the user reviews the story's version 5)
- Why: version 4 drew every game in full, so the views grew with the couch: with seven games Tonight's plate ran under the tab bar and the Games tab grew by about 1,000 px (3,257 to 4,263). Now the plate shows its head and at most three rows (past three games, the two that need you first and one fold row: a face a game, "All set" or "N to set", opened in place); each card's glance is the move's own row (three small tiles, who they are once set, the verb as text, as Tonight's rows say it), 3,285 px for seven games; its tiles open the plates in place. Three games look as they did. The one-line strip elsewhere keeps its faces only up to three games and drops them on the Games tab, whose cards show who.
- Rejected: version 4's plates in every card (about 130 px a game); a pop-up for the glance (an extra layer for the common question, "who did I start?"); folding the games that need you (they lead, and the head counts them all); the outlined button in the glance's row (it took the names' room: four lines a row at 390).
- Rests on: docs/design-round/strip-night-spec.md, "However many games are going"; night-fixture.js --extra=4; the story's version 5.

## 2026-11-19 · The episode night's heights stay as built: Tonight's plate a head and three rows (past three games, two and a fold), a game card's glance one row
- Decided by: the user, taking Claude's recommendation ("i want your recs for all three, then continue")
- Why: three rows fit the real night (a lineup, a pick, a claim) with no fold; the fold only comes past three games; the glance costs about 4 px a card (seven games on Round 3's tab: 3,108 px without it, 3,136 with it). The tab's length is its leaderboards, a separate question.
- Rejected: two rows (it folds an ordinary Wednesday).
- Rests on: docs/design-round/strip-night-spec.md, "However many games are going"; the story's version 6.

## 2026-11-19 · A full lineup carried in from last week is set while the window is open: no yellow, no reminder; only something missing is due
- Decided by: the user, taking Claude's recommendation (every check had said the same)
- Why: a carried full lineup is a real lineup that scores; calling it due from airtime made the yellow and the after-airtime reminder a weekly false alarm for everyone who watches later, which teaches Joanna to ignore the yellow the week something is missing. A starter gone, an empty slot or no pick stays due.
- Rejected: due from airtime (the own-pace rule of 2026-11-14, written for the one seat a Commissioner switched to its own pace).
- Rests on: src/lib/server/due-moves.ts, db/reminders.js, src/new/show/your-move.ts; tests/own-pace.test.js, tests/your-move.test.js; check-lock-in.js --moves=kept.

## 2026-11-19 · Lock in is a real lock: a seat's mark on the episode in each game (ep.lockedIn), closing its window as watching would, set in every game of the person's on the season; Undo within a minute only
- Decided by: the user (build it), its shape by Claude (default)
- Why: Lock in carries the honour system and the user's rule that nobody watching live changes a move by mistake. A browser-only lock didn't follow you to another device and the server still took a change. In the league state the mark closes the window wherever the engine reads it (GhostLogic.lateWindow: the move routes' lateMark, a question's answers, Weekly Calls' own copy in calls.ts), with no migration. The toast's Undo is a mis-tap's, never a change of heart mid-episode, so the server allows it for a minute.
- Rejected: a column beside the watch mark (show_follows or league_memberships: every caller of the window would have to read it, and a migration); unlocking any time (a lock you can lift isn't one); locking at airtime for everyone (takes the window from people who watch later).
- Rests on: StateLogic.GhostLogic.lockIn, unlockIn, lockedInFor; GameView.watching; /api/seasons/[seasonId]/lock-in; scripts/dev-test/check-lock-in.js.

## 2026-11-19 · Look C is the app: the ?strip switch, looks A and B, the ?carried simulation and Your moves' honour note are gone
- Decided by: the user's pick (2026-11-18), built
- Why: C with Lock in was the pick; the started gate ("Have you started watching?") replaced the honour note in C, so it could no longer show.
- Rejected: keeping the switch (two apps to keep right).
- Rests on: src/new/show/strip-night.ts, strip.tsx, dock.tsx.

## 2026-11-20 · The settings overhaul: every cut and addition approved, Backstage retired
- Decided by: the user, on the proposals page ("Settings proposals: yes to your recommendations, except yes to A5. Let's talk about
  C8."). Then C8: "We've pretty consistently been using ChatGPT, so i think we should drop grok and just have the chatgpt link".
- Why: the audit found settings in about 25 places, filed by when they were built rather than by what they're about. Many no longer
  earn a control, and things people expect are missing.
- What:
  - C1–C49 as proposed, with C8 going further: Grok and the AI setting go.
  - Additions A3, A5–A9, A11, A13–A17 and A19–A20; A1–A2 wait on BACKLOG 185.
  - Backstage retired, so each game has Manage this game.
- Rests on: docs/PLAN-settings-overhaul.md; docs/design-round/settings-audit.md; https://claude.ai/artifact/3VjAovJaVsBkfZcLEqoY4V.

## 2026-11-20 · Settings, Round 0: homes by subject, one gear on every bar, the four names
- Decided by: the user, taking the recommendations on Round 0's story ("I agree shape 1 is probably best"; the gear; "Use all
  four"). The reviewers had split on the first two.
- Why: Shape 1 won or tied every situation's taps and passed all five of PFD's first-view requirements. Its weakest point was
  getting in (four homes, four doors), and one gear fixes that.
- What:
  - **Homes:** every setting lives on its subject: Your settings, This show, This couch, This game.
  - **Your settings' first view:** groups with their values, not questions, plus a "Your shows, couches and games" row that opens
    each home.
  - **The way in:** one gear on every bar opens that thing's own settings page. The ⋯ keeps only things to do.
  - **Names:** Manage this game (a show's list: Games you run); Helper for the Game admin; waivers' presets Relaxed · Standard ·
    Strict; Skip possible spoilers for Quiet nights.
  - **Round 1's bar on the built screens:** PFD 80 or more, Impeccable 32 or more out of 40.
- Rejected:
  - **One Settings with tabs (Shape 2).** You choose a scope before any setting, and a show and a couch were told apart by one
    word.
  - **Questions first (Shape 3).** From inside a show or a game it still needs the doors. Questions can be added on top later if
    people get lost.
  - **Another grey-box pass.** Polish belongs to the built screens.
- Rests on: docs/design-round/settings-r0-spec.md, -first-view.md, -shape.md, -names.md; scripts/dev-test/story-settings.js; the story
  https://claude.ai/artifact/UkbTP7G4f7uQhVqp32UMNm.

## 2026-11-20 · Settings, Round 1: a switch that can't ring reads Off; Not now stays; mute by the next episode in Round 2; quiet rows
- Decided by: the user, on Round 1's story ("Your picks on all four, and fix the sheet's ring too").
- Why: the check's two reviewers split on the first, and the other three weren't settled by the rules (docs/design-round/settings-r1-check.md).
- What:
  - **A switch that can't ring right now reads Off,** read-only, its line saying why: on Notifications while no phone gets them
    ("Chosen · comes once notifications are on"), and on a muted show's quieted kinds ("Quiet while it's muted · back when you
    unmute"). Reminders stay On on a muted show: they still come.
  - **Not now on the plate stays as Settings D has it:** gone on that phone for good; Notifications' row still says Off.
  - **Mute gets "Until the next episode" as its first choice in Round 2,** with the show's own page (the clock's three stay).
  - **Your settings stays quiet below your name:** no caption plate for the identity; the plate's yellow stays the page's one signal.
  - **The shared sheet focuses itself when it opens,** not its Close button (the keyboard keeps the first control), so a sheet opened
    from a link shows no yellow ring on Close.
- Rests on: docs/design-round/settings-r1-spec.md, -first-view.md, -shape.md, -check.md; the story https://claude.ai/artifact/97sfST4Ut41ib5HUHJPpjH.

## 2026-11-21 · Settings, Round 2: leaving drawn quiet; three results choices; no art, no band
- Decided by: the user, on Round 2's story ("I'll go with your recs").
- Why: the rules didn't settle these three (docs/design-round/settings-r2-check.md): PFD wants no red in the first view, and a short
  page puts the last row there.
- What:
  - **Leave all my games here, Remove from my shows and a game's Leave this game are drawn quiet,** still last after a gap: a plain
    label and a muted icon. The hold (or the Undo's toast) carries the red, so red means only the dangerous step.
  - **When results show here keeps three choices** (your default, after I've watched, straight away), so a choice pinned on one show
    survives a later change of the default. It sits in a fold most people never open.
  - **A show with no art gets no band:** just its name, at 44 px. No initials plate.
- Rests on: docs/design-round/settings-r2-spec.md, -first-view.md, -shape.md, -check.md; the story https://claude.ai/artifact/YMCNuwKciTJuGD91Q9XYrd.
## 2026-11-21 · A sport's game scope on the team's page: Start a game on's rows, each saying how many games and whose players
- Decided by: the user, taking Claude's recommendation (the story: https://claude.ai/artifact/MzFTpBSjZpDdcpMnyrpsYJ)
- Why: the team's four ways in looked like four kinds of thing, and Start a game… promised the season but opened on the next game. As one group of rows (The next game; Their season, "N games left · Bills players only"; a series; a picked rival's Every <rival> game) the scopes read as siblings under the one yellow, and Their season opens on the season.
- Rejected: "The Bills' season" as the row's title (the team's name sits in its line, the title stays short); whose players on the yellow plate or Pick'em (they pick no players).
- Rests on: src/new/sports/team.tsx; docs/design-round/sports-scope-spec.md, sports-scope-first-view.md, sports-scope-shape.md.

## 2026-11-21 · A draft says whose players it draws from, and one too big for its scope is caught before Start with Make it shared
- Decided by: the user, taking Claude's recommendation
- Why: a team's season draws only that team's players (2.8), so the screen says it ("Draft from: Bills players only · 74", following How long) and our check counts the scoped pool. Shared (drafted blind) always fits and keeps the size the maker chose.
- Rejected: "Draft N each" as the fix (changes the size; everyone's players stay their own, but it doesn't always fit a position-limited lineup either); the server's refusal after Start (the old way).
- Rests on: src/new/couch/gallery-bold/whose.ts, bold-sheet.tsx (the Start bar's warning), leads.tsx; src/lib/server/start-spec.ts (`wizard.scope`).

## 2026-11-21 · Settings, Round 3a: the gear stays; the waiver window's week moves onto Manage this game now
- Decided by: the user, on 3a's story (https://claude.ai/artifact/53oCgbQkJdW1e6RARGWP73): "keep the gear; move the waiver window's
  week onto Manage this game now".
- Why: the rules didn't settle either (docs/design-round/settings-r3-check.md). The gear: Round 0 chose one gear on every bar, and a
  game's only settings are its runner's. The week: PFD's leftover (findings 1, 2 and 6) was that the job and Replacing people who
  leave both left for a Waivers page sorted by game, with its own settings.
- What:
  - **The gear** on a game's bar opens Manage this game for whoever runs it, as built. No separate key.
  - **The open week is a job that opens in place** on the game's Manage this game: who's picked (never what), Pick for them, Run
    now, and the window's Change or Turn it off.
  - **Replacing people who leave opens in place** like the page's other lines: this week (Open a waiver window), the last run with
    Undo, how waivers work (the feel and Fine-tune, the Commissioner's; a Helper reads it as a value), and What players see. Its
    value names how windows come ("When your team is short · every 3 episodes").
  - **Pick for them is on a person's sheet** in Who's playing while a window is open, for a Helper too. A Helper's row is a door
    only then.
  - **Backstage's Waivers page is gone.** Its old address lands on Games you run, and the API is unchanged.
- Rejected: a key for "you run this" on a game's bar, with the gear only for your own settings; leaving the week for 3b.
- Rests on: src/new/backstage/waivers.tsx (WaiverJob, WaiverRule), game-settings.tsx, manage/people.tsx, manage/choice.tsx.

## 2026-11-21 · Tonight is the night, the Games tab is what you can play, a game's page is the season
- Decided by: the user ("Tonight is essentially a what happened last time tab"; "maybe this calls for the games tab to be more of a game launcher"), with Claude's split by time, which the user took ("Start")
- What: Tonight's games section shows the last episode for everyone in each game you play (a card a game, closed to your night, open to everyone's); someone who only watches sees no game's results there, only the couch's quick games for the next episode (or a season game open to join) to Join; the Games tab becomes the way into games (quick games first, your season games one line each, games to join, start one, your record) and loses its leaderboards and Last picks; the full season stays on each game's page.
- Why: the Games tab's rows and Tonight's opened cards would show the same leaderboard and picks twice; split by time, each place has one job, and someone with no games gets a place built to bring them in.
- Rejected: both tabs keeping a leaderboard and last picks (they'd drift apart); Tonight showing a watcher the couch's results as a teaser (the user: it won't show results or standings if they are not in it).
- Supersedes: Phase 0's decision 4 (2026-11-14: the Games tab kept for leaderboards and last picks) and Round 3's "what's on for me" as the Games tab's job (2026-11-18), once the Games tab's page is built.
- Rests on: docs/design-round/tonight-night-spec.md.

## 2026-11-21 · Everyone's night shows five people: the top three, the one just ahead of you, and you
- Decided by: Claude, default (the user proposed the top four and you, then left the call open: "I'm open to anything that makes sense")
- What: five or fewer, everyone; you in the top five, the top five; otherwise the top three, the person just ahead of you and you, with a gap mark; See all opens the game's episode sheet.
- Why: the person you can pass next is the comparison that moves you (today's "12 behind" line says the same); the fourth place means little to someone tenth.
- Rejected: the top four and you (the user's first idea: keeps a fourth leader the person tenth can't reach); the Games tab's top three and you (four rows, no one to chase).
- Rests on: docs/design-round/tonight-night-spec.md, "The five rows".

## 2026-11-21 · A one-episode game is called a quick game
- Decided by: Claude, default
- What: "quick game" in the app's words wherever one-episode games are offered or listed; a season game is "a season game" only where the two are set side by side.
- Why: it says what makes it easy (one move, over the same night), which is the ease the user wants to encourage; "one-episode game" and "night's game" are the code's words.
- Rejected: "one-episode game" (accurate, heavy); "Tonight's game" (clashes with the Tonight tab); "mini game" (reads as a toy).
- Rests on: docs/design-round/tonight-night-spec.md, "Three places, three jobs".

## 2026-11-21 · Quick games are encouraged by ease and spirit only
- Decided by: the user ("incentivize people just via the ease and spirit of the app"); its rules by Claude
- What: quick games come first wherever games are offered; who's in shown as real faces; one-tap Join; only real lock times; winners named, nobody scolded; no dismiss, count or reminder on a watcher's Join row (it's a listing, asked once); couch points unchanged and unshown.
- Why: friends playing is the pull; pressure would make Joanna feel hustled (the round's frame: never a casino's pressure tactics).
- Rejected: streaks or rewards for playing quick games; "you missed out" lines; a banner inviting a watcher to play.
- Rests on: docs/design-round/tonight-night-spec.md, "The encouragement, by ease and spirit".

## 2026-11-21 · Tonight's motion is what changed, once per episode
- Decided by: Claude, default (the user: "open to animations as you scroll sections or components into view")
- What: a card's change (place, arrow, bars, a bingo line) plays the first time it scrolls into view after a new episode, then stays still; nothing else moves on scroll; none with reduced motion.
- Why: motion that carries the news is read; motion on every card at every visit slows reading and repeats the reveal's moment.
- Rejected: every block fading or rising in as it scrolls (decoration, every visit).
- Rests on: docs/design-round/tonight-night-spec.md, "Motion".

## 2026-11-21 · Tonight's night shows bingo and trivia, not Call it
- Decided by: Claude, default, from the user's 2026-11-09 decision (Call it, predictions, polls and how your calls went stay off Tonight until a session on extras brings them back)
- What: the night's extras card holds the couch's bingo cards for the episode and this week's trivia scores, for whoever played; Call it stays off.
- Why: the user asked for everyone's trivia and bingo; Call it was switched off on Tonight by the user's own decision, which this round doesn't reopen.
- Rejected: Call it as a third line (the extras' general control, but reopening a settled decision without the user).
- Rests on: src/new/show/tonight.tsx NextEpisode (`more = false`); docs/design-round/tonight-night-spec.md.

## 2026-11-21 · A one-episode game is named by itself everywhere it's offered
- Decided by: Claude, from the check (both reviewers: "Join Survival Pool" on a "Who survives?" row, beside a Survival Pool you play)
- What: a quick game's card, Tonight's Join row and the join sheet say its own name without the episode it was named for ("Who survives?"); the sheet says it plays that episode only.
- Why: the base game's name made two games read as one, and a player already in the season pool would skip the Join or join the wrong thing.
- Rejected: the base game's name (what the sheet said before), the name with its episode (the block already names it).
- Rests on: docs/design-round/tonight-night-check.md.

## 2026-11-21 · The check: PFD 63/100, Impeccable 26/40; one batch fixed, five things left open
- Decided by: Claude, through the process (one check, one batch)
- What: the batch and what's left are in docs/design-round/tonight-night-check.md; the ledger's bars and a results line in the top strip go to the user as choices.
- Why: the rules settle the rest; those two touch an approved component and a settled order.
- Rests on: docs/design-round/tonight-night-check.md.

## 2026-11-21 · Tonight's night is one row a game, about 64 px; who scored and why is a tap deeper
- Decided by: the user ("The games section of tonight take up WAY too much vertical real estate"); the row's form by Claude through Impeccable
- What: each game a row (place and movement left; name, small faces with their marks and the news in the middle; the change right), opening everyone's night in place, each person a one-line row with their picks inline; the ledger (who scored and why) left Tonight for the person's sheet, one tap from your row; quick games, bingo and trivia a row each; four rows, then a fold. The closed section went from about 1,000 px to 424 px on the zt couch (three games, a quick game, bingo, trivia).
- Why: a card of about 185 px a game ran the section past a screen for three games; the glance needs a row, the detail is on demand.
- Rejected: trimming the cards' spacing (still a screen for three games); keeping the ledger in the open state (about 280 px more, and your detail is on your sheet).
- Rests on: docs/design-round/tonight-night-spec.md; the story's version 2.

## 2026-11-21 · Tonight's rows are led by the game; one-episode games first, each led by who won
- Decided by: the user ("too much emphasis on the place you're within the game. There should be more on the game name and length (so shorter and one episode games are first) ... a one episode game should maybe have its own subsection and show the winner"); the form by Claude through Impeccable
- What: the section in two groups, "One-episode games" (each led by who won it, with the couch's bingo and trivia led by who got a line first and who scored best) then "Longer games" soonest to end first; a longer game's row leads with its name in caps and its length ("Season · 7 left", "Eps 4–9 · 3 left"), the night's change on the right with your place small under it; "So far" once on the heading.
- Why: Tonight answers which game and how long first; your place is the game page's lead. One-episode games are the low-commitment way in, so they lead and say who won.
- Rejected: a game's place as the row's big number (version 2); "quick game" as the group's name (the user's words are "one episode games").
- Rests on: docs/design-round/tonight-night-spec.md; the story's version 3.

## 2026-11-21 · Tonight has a row for every kind of game, and every engine change names the screens it reaches
- Decided by: the user ("make sure there's a tonight one row designed for every game type ... if a new engine capability is added or modified, we need to have a record of all UI areas that need to be reviewed"); the registry and map by Claude
- What: src/lib/game/night-rows.ts declares each of the 15 main blocks' Tonight row (faces, change, second line, place, open), a Record over MainBlock so a new block fails tsc, with tests/night-rows.test.js reading the grammar's list; night.tsx reads it. docs/UI-REVIEW-MAP.md lists every screen each kind of engine change reaches and which checks fail; AGENTS.md points every session to it.
- Why: the row was generic past the three kinds the couch plays; a new capability would have fallen back silently.
- Rejected: a design per game base (56 bases share 15 main blocks); relying on the gameplay coverage matrix alone (its ledger has never been used, and it doesn't fail anything).
- Rests on: docs/UI-REVIEW-MAP.md; src/lib/game/night-rows.ts; the story's per-pattern frames.

## 2026-11-21 · Bingo and trivia are Last time's quiet expander, not games; trivia shows who got each question right
- Decided by: the user ("the bingo and trivia that always occurs can be toned down. Just an expander ... the moments that hit and who got bingo ... trivia should show questions and answers and who got it right ... it's actually just a every episode occurring feature")
- What: out of Your night's one-episode group; one row in Last time ("Bingo and trivia", who got bingo and your trivia score), opening to the moments that hit and who got bingo, then each question, its answer and who got it right. Trivia's answers show only once you've played the round. The trivia read now carries which questions each couch member got right once you've played (never their wrong answer); bingo's read carries the moments that hit across the couch's cards.
- Why: bingo and trivia come with every episode for everyone who follows the show; set out as game rows with winners, they read as games someone started.
- Supersedes: trivia's "someone else on the couch sees only your score" (src/lib/server/trivia.ts), now a score plus which questions they got right.
- Rejected: per-person bingo cards as glyphs and trivia dots in the games group (version 3).
- Rests on: docs/design-round/tonight-night-spec.md, "Bingo and trivia: Last time's, not games".

## 2026-11-21 · Tonight's night approved as version 5
- Decided by: the user ("Looks good!", on the story's version 5)
- What: Tonight's games section as built on branch tonight-night through 18e313d9: one row a game led by its name and length, one-episode games first led by who won, the longer games soonest to end first, every kind of game's row (night-rows.ts), everyone's night in place, the Join row in the next episode's block, Bingo and trivia as Last time's expander. Still open: BACKLOG 239 (one-episode or quick game) and the round's two choices (a results line in the top strip; the ledger off Tonight).
- Next: the Games tab as the way into games (the spec's "Three places, three jobs"), in a fresh session.
- Rests on: the story https://claude.ai/artifact/1y8nHXhkub2XuSiMwwWykp (version 5); docs/design-round/tonight-night-*.md.

## 2026-11-21 · Tonight's night ships with the Games tab, not before
- Decided by: the user ("We'll wait for the games tab")
- What: branch tonight-night isn't merged or pushed until the Games tab's round (the way into games) is built and approved; then both go together.
- Why: the two pages split one job between them (Tonight the night, the Games tab what you can play); alone, Tonight would repeat the Games tab's leaderboards and Last picks.
- Rejected: shipping Tonight alone before Ep 10 (Claude's recommendation: the couch would have seen it after Ep 10).

## 2026-11-21 · The Games tab is the way into games: the next episode's one-episode games, your longer games a row each, games to join, Start, your record
- Decided by: the user's split (2026-11-21, "Three places, three jobs"); the page's order and rows by Claude through Intent, PFD and Impeccable
- What: For Ep N (yours, then the couch's with Join, then Start a one-episode game with Again, then the episode's extras folded); Your longer games, a row each (Tonight's row: name and length, who you've got for the next episode as small faces, your place), soonest to end first, five or four and a fold; Longer games to join; Start a longer game; your record as one row to the finished games' page. Someone who only watches gets the same page without their own games.
- Why: the smallest step first, and one place for each fact: the night is Tonight's, the season the game's page's.
- Rejected: keeping each game's leaderboard and Last picks (Tonight's open row and the game's page hold them); the newest episode's results on the tab (Tonight's one-episode group).
- Supersedes: step 6's Games tab (2026-11-15: a row with a mini leaderboard and Last picks) and Round 3's "what's on" order (2026-11-18), as the decision above said it would.
- Rests on: docs/design-round/games-launcher-spec.md, -first-view.md, -shape.md.

## 2026-11-21 · Who you've got stays on the Games tab as the row's faces; the glance's opened plates leave
- Decided by: Claude, from two settled decisions (2026-11-18: "The Games tab shows who you've got at a glance, as face plates"; 2026-11-21: "your place per game in a line, nothing more")
- What: a longer game's second line shows your next episode's people in the game's own shape (glanceShape: starters, a pick, a team with who's out greyed, a claim) at 22 px, four then "+n", with the move's words; the plates that opened in place go (the game's page and Your moves have them).
- Why: both decisions hold: who you've got is seen at a glance, and the row stays one line's height.
- Rejected: dropping the faces (the 2026-11-18 decision's reason: "we mention Thien but never show her face plate"); keeping the plates opening in place (a row grows past a row).
- Rests on: docs/design-round/games-launcher-spec.md, "A longer game's row".

## 2026-11-21 · A longer game's whole row opens its page; its move stays the strip's
- Decided by: Claude, through PFD (R4: one target a row) and Phase 0 decision 8 (one yellow a view)
- What: the row is one link (the game's page; mid-draft, the draft room); a due move shows the strip's small dot and its words. One-episode games keep their button (the move is the whole game).
- Why: step 6's card had four look-alike targets; the strip and Your moves are where a move is made.
- Rejected: an outlined button on each longer row (a second target, and Pick, Set and Draft side by side on every row).
- Rests on: docs/design-round/games-launcher-first-view.md, L3.

## 2026-11-21 · A game nobody new can join isn't listed on the Games tab
- Decided by: Claude, default
- What: Longer games to join lists the couch's games you could join or ask to (Join, Ask, Asked); one that's locked to newcomers is left to the couch's page.
- Why: a row with nothing to do is a dead end on a page whose job is the way in.
- Rejected: a Locked row (today's): it reads as an offer that refuses.
- Rests on: docs/design-round/games-launcher-spec.md, "A longer game to join's row".

## 2026-11-21 · The Games tab's check: PFD 71/100, Impeccable 26/40; one batch fixed; two choices to the user
- Decided by: Claude, through the process (one check, one batch)
- What: the batch and what's left are in docs/design-round/games-launcher-check.md; the strip's words beside a one-episode game of the same verb (BACKLOG 240) and Tonight's next-episode rows taking this tab's form (BACKLOG 241) go to the user.
- Why: the rules settle the rest; those two touch approved components (the strip, Tonight's night).
- Rejected: dropping the kind dot (Impeccable's advice; it's Tonight's row's grammar, so the due dot went instead, PFD's call on what's noticed first).
- Rests on: docs/design-round/games-launcher-check.md; the story https://claude.ai/artifact/5D9STJ6R4jFVgtkKEdCdpx.

## 2026-11-21 · The stat of the week sits in Last time, a step under who left
- Decided by: the user ("we had a cool little section that included stat of the week. Should that be moved up?"; Claude's recommendation, taken)
- What: the stat of the week's plate moves from the bottom Stats card into Last time, under who left and above the GIFs, its title a step under the Out plate's (18 px against 19) so who left leads; the two leader boards and All N stats stay at the bottom.
- Why: it's picked from your latest episode (cast-stats.ts featured: a stat with a clear leader that moved in it), so it's what happened last time, for watchers and players alike.
- Rejected: moving the whole Stats block up (it would push the games down for the boards' sake).

## 2026-11-21 · The strip names a pick's game when another pick game is on for the episode (BACKLOG 240)
- Decided by: the user ("i agree with your recs"), on the Games tab's check
- What: a pick's strip words become "Survival Pool: pick who survives" (the name the Games tab's row gives it) when another pick game covers that episode, yours or the couch's; a one-episode game's own pick says its name ("Who goes home?"). Alone, a pick keeps "Pick who survives". src/new/show/pick-words.ts; tests/strip-pick-words.test.js.
- Why: "Pick who survives" over a one-episode game called "Who survives?" that you're not in read as that game (both reviewers: Joanna taps the wrong one).
- Rejected: renaming one-episode games away from the pick's verb (they're named by whoever starts them).
- Rests on: docs/design-round/games-launcher-check.md.

## 2026-11-21 · Tonight's next-episode rows take the Games tab's form (BACKLOG 241)
- Decided by: the user ("i agree with your recs")
- What: Next · Ep N+1 lists your one-episode games as the Games tab's QuickRow (You're in, who's in, your move's state and its button) and the couch's to join as its join row (faces first, what it asks, Join or Ask); Round 3's night row is gone.
- Why: one game looks and works the same on both tabs (PFD's L2: one form per fact).
- Rejected: Tonight's rows staying as they were (two forms of one game, one with a button and one without).
- Supersedes: the Next block's rows in the 2026-11-21 "Tonight's night approved as version 5" entry.
- Rests on: docs/design-round/games-launcher-spec.md, "A one-episode game's row".

## 2026-11-21 · "One-episode game" is the app's word; "quick game" was the round's shorthand (BACKLOG 239)
- Decided by: the user ("i agree with your recs")
- What: wherever a person reads it, a game over one episode is a "one-episode game" (Tonight's group, the Games tab's Start row); "quick game" stays only as the docs' and code's shorthand.
- Why: it's what the user called them.
- Supersedes: "A one-episode game is called a quick game" (2026-11-21).
- Rests on: BACKLOG 239.

## 2026-11-21 · The Games tab as the way into games approved, with Tonight's night; both merge together
- Decided by: the user ("Approve continue here", on the story's version 2)
- What: the Games tab as built on branch tonight-night through 29b5fd30 (the next episode's one-episode games first, your longer games a row each, longer games to join, Start, your record; the strip's pick words; Tonight's next rows in this tab's form), merged to master with Tonight's night (approved as version 5).
- Rests on: the story https://claude.ai/artifact/5D9STJ6R4jFVgtkKEdCdpx (version 2); docs/design-round/games-launcher-*.md.

## 2026-11-21 · Settings, Round 3b: changing a game once it's under way, as built
- Decided by: the user, on 3b's story (https://claude.ai/artifact/SCCquWVBtn7qhotipLmcyx): "Agree with your recs" (all four).
- What:
  1. **The players' vote on a moment added mid-season decides** (more than half; else the most votes when the next episode airs;
     nobody voting keeps the default; a tie is the Commissioner's call). It doesn't advise.
  2. **New points for a moment a game already had count from the start**, as today, and the players are told. Points kept by
     episode stays a possible engine step, not planned.
  3. **The default for a moment added mid-season reads the show's format:** Survivor's and The Traitors' from the next episode
     (so Survivor 51's three games, for any moment added from now on); The Challenge's and a show's first season here from the
     start. Nothing already scored moves.
  4. **No Lock now on episode night's plate for runners:** the lock stays on Manage this game, two taps from the game's gear.
- Rests on: docs/design-round/settings-r3b-spec.md, -first-view.md, -shape.md, -check.md; src/new/manage/moments.tsx,
  src/lib/server/moment-votes.ts, db/rulebooks.js recordAddedMoments, state-logic.js momentFrom.

## 2026-11-21 · Settings, Round 4: the words and the ripple, as built; Recent changes keeps its name
- Decided by: the user, on Round 4's story (https://claude.ai/artifact/5mLdnBLiwQik8SiK3BifEz): "I agree with your rec, carry on".
- What: Round 4 as built on branch settings-r4 (one set of words across Start a game and Manage this game, old homes followed, one
  Recommended tag, Not now on every confirm, Leave the pool as a hold, Lineups hidden gone from Start a game, How it plays saying
  Round 3b's two rules). **Recent changes keeps its name** (Round 3's shape had assumed "Changes in these games").
- Rests on: docs/design-round/settings-r4-spec.md (its glossary and the check).

## 2026-11-22 · The hub's scores strip (sports-couch A1) approved as built
- Decided by: the user ("A1 is approved as built"), on the story https://claude.ai/artifact/YBP1Xv93MfsfJSQXiY7VLq.
- What: the scores strip under the guide bar as built in the sports-couch lane (88 px, the Scores tile, scorebugs that swipe, the
  Scoreboard and On TV's sports cards gone), with the build's calls standing: a hidden game that has begun says "Started" and its
  time (never the clock, FINAL or a live count); a final asks before showing its score, even with hiding off; before kickoff the
  records sit in the score slot, possession is the small triangle, and the line reads "LAC by 3".
- Rejected: the check's suggestions (records beside the abbreviation, a ball glyph, "LAC −3"): BACKLOG 253 (b), closed.
- Rests on: docs/design-round/hub-scorebug-shape.md; docs/PLAN-sports-couch.md, A1's build notes.

## 2026-11-22 · The league card in Your shows (sports-couch A2) approved as built
- Decided by: the user ("Approve"), on the story https://claude.ai/artifact/XixM9yKB4CeHeANg5zcZg9.
- What: each league you follow a team in or play in is a 72 px card among the show bands, placed by its next game (the clock
  alone); the league, its week, the couch's teams as marks (yours ringed), one muted line (your games and place, else the couch's
  games, else who leads by record, never for anyone hiding scores or while a recent game is unseen, else who follows them);
  off-season one 48 px line; no chevron; the solo hub's cards above its poster shelf. Until B1, a tap opens today's league sheet,
  which now leads with your games in that league (the due move in its own words) and steps Play this week's games down to an
  outline while a move is due.
- Rejected: the critique's quiet caption tag for the week (the brief's "a smidge subtler"); a mark instead of the team's name on
  the off-season line (the brief's example); DESIGN.md's chyron focus ring over the strip's (A1's) inset ring.
- Rests on: docs/design-round/hub-scorebug-shape.md; docs/design-round/hub-league-card-check.md; docs/PLAN-sports-couch.md, A2's
  build notes; BACKLOG 254.

## 2026-11-22 · A league follow is its own table, and your team a flag on the team follow (sports-couch A3)
- Decided by: the build session (the step's to decide, PLAN-sports-couch.md A3), pending the user's review.
- What: `league_follows` (user, league) answers "is this league on my shows"; following a team follows its league; unfollowing a
  league leaves its teams followed; your team in a league is `team_follows.my_team` (one a league: the first followed, changeable
  on the team's sheet). Migration 0313 carries existing team follows over, so no card moves.
- Rejected: a league-wide row in `team_follows` (its key and columns are a team's, and every reader would have to skip it);
  your team on `league_follows` (it would be lost with an unfollowed league while the teams stay followed).
- Rests on: docs/design-round/league-follow-spec.md; docs/PLAN-sports-couch.md, A3's build notes.

## 2026-11-22 · Following is a quiet fill with a check, everywhere (sports-couch A3)
- Decided by: the user ("I'll go with your recommendation"), on A3's story https://claude.ai/artifact/FJGQbCjxmyTgSqkEKWmtd3.
- What: the follow toggle's on state is a raised panel fill with a check and the foreground's text, one width either way; Follow an
  outline. One look on search's league row, the league's sheet and the team's sheet (which had a filled white pill).
- Rejected: the white pill everywhere (the check: the loudest thing on a sheet after the yellow, against R2's "quieter than a due move").
- Rests on: docs/design-round/league-follow-check.md.

## 2026-11-22 · A league's page and its This week (sports-couch B1, session 1)
- Decided by: the user ("I'll take your recs"), on B1's story https://claude.ai/artifact/Nksn54s8dmHHRPYMxuJJ9c; approved as built.
- What: (1) Standings and Chat join the league's tab bar only when each is built (three tabs now, five by B1's end). (2) The page
  follows the sports pages' score rule (results show unless you hide sports scores; Show records shows them all for the visit), not
  the hub's 36-hour ask. (3) A3's follow line on the league sheet goes with the sheet; the page keeps only Follow in its bar.
  (4) The three open look items go in with B1's next tab (BACKLOG 254 j).
- Also settled in the check, by the process's rules: Play this week's games never yellow on This week (Play the season on Games
  only); one reveal (Show records), not a Show the score on the rivalry too; a hidden old game still says "Started" (2026-11-09).
- Rests on: docs/design-round/league-page-spec.md, -first-view.md, -shape.md, -check.md; docs/PLAN-sports-couch.md, B1's build notes.

## 2026-11-22 · A league's Scores tab (sports-couch B1, session 2)
- Decided by: the user ("Approve, take recs"), on B1 session 2's story https://claude.ai/artifact/SChZpFJzYWthMNrxmr5Whm; approved as built.
- What: (1) No Play button on Scores' rows: a row opens its game, whose sheet holds Start a game on it (B4 makes it the Play sheet).
  (2) Show scores for the chosen week stays beside each row's eye, and asks first. (3) A daily sport's switcher is a scroller of its
  season's game days, not the spec's Monday-to-Sunday seven with arrows (38 px chips).
- Also settled in the check, by the process's rules: the chosen chip's rule in ink, not yellow (one yellow a view); the bar keeps the
  league's now on every tab; the strip's eye box, possession triangle and faces kept (A1's approved bug).
- Rests on: docs/design-round/league-scores-spec.md, -first-view.md, -shape.md, -check.md; docs/PLAN-sports-couch.md, B1 session 2.

## 2026-11-22 · A league's Games tab (sports-couch B1, session 3)
- Decided by: the user ("I'll go with your calls on the recs. I don't want to build anything now that would be obsolete soon"), on
  B1 session 3's story https://claude.ai/artifact/4ncmkRanywVoPbH6N7pTjh; approved as built.
- What: (1) Solo sports play waits for C4: no interim sports game with computer players on no couch (it would be obsolete once C4
  designs the lone fan); meanwhile a solo player's Games offers Start a couch · Join one and nothing that can't be done. (2) The
  group is "Your team", not round 2's "On your own": every start is on the couch.
- Also settled in the check, by the process's rules: starts are quiet rows on Games unless this week's is the plate; a rival's
  Start is a quiet text button; the focus ring, the marks' 11 px letters and the folds stay as the app has them elsewhere.
- Rests on: docs/design-round/league-games-spec-2026-11-22.md, league-games-first-view.md, -shape.md, -check.md; docs/PLAN-sports-couch.md, B1 session 3.

## 2026-11-22 · A league's Standings tab, with BACKLOG 254 (k) (sports-couch B1, session 4)
- Decided by: Claude, on the user's "Continue" after B1 session 4's story https://claude.ai/artifact/9ydPz541VZbpKE5u8sZXvY, read as
  taking the four recommendations (as at the earlier tabs' reviews); open to the user's change.
- What: (1) The couch's faces go on the line under a team's name, so the name has its line (a face beside it cut it to "Cow…").
  (2) No playoff line we keep ourselves: seeds in Conference and ESPN's In and Out carry it. (3) Basketball opens on Conference,
  every other league on Division. (4) The chosen view: Studio's ink fill, Night's raised panel with an ink outline (the white fill
  was the tab's loudest thing).
- Also settled in the check, by the process's rules: every division leader says so by conference; each sport's deciding number in
  ink; rows carry a chevron; the whole tab held as one behind Show the standings for anyone hiding sports scores or watching one
  of its games as if live; 254 (k): Hide sports scores reads as on until it's known.
- Rests on: docs/design-round/league-standings-spec.md, -first-view.md, -shape.md, -check.md; docs/PLAN-sports-couch.md, B1 session 4.

## 2026-11-22 · A league's Chat (sports-couch B1, session 5)
- Decided by: the user ("Let's finish here quickly using your recs in each question"), on B1 session 5's story
  https://claude.ai/artifact/9mPL5VhwWxUYVyfXzEs8yi; approved as built.
- What: (1) Two places to talk about one game stay as they are (a fantasy game's own chat, and the room's thread for the real game);
  watch a real Sunday before merging them (BACKLOG 254 s). (2) A game row's chat count and This week's room line are follow-ups
  after the lane's merge (BACKLOG 254 q, r). (3) The lane's merge is its own step: rebase onto master, rehearse 0313 and 0314 on a
  Neon branch, push only on the user's word, never on a Wednesday.
- Also settled in the check, by the process's rules: a hidden game is "on" by the clock alone (the leak); the game tag is words, not
  a control; the chosen chip in ink; the fold compact; the couch hub's feed leaves room rows out.
- Rests on: docs/design-round/league-chat-spec.md, -first-view.md, -shape.md, -check.md; docs/PLAN-sports-couch.md, B1 session 5.

## 2026-11-22 · A team's schedule rows: the one-team form, with the couch on them (sports-couch B2)
- Decided by: the user, asking for "the best UI/UX decision plus the most engaging", taking Claude's recommendation; then "you can
  still use faces, because if they did upload I agree it'd look better" (many people won't upload a photo).
- What: a team's schedule rows stay the scorebug's one-team form (the date, the opponent, the bug's status column and spoiler rule;
  the team isn't repeated on every row). Engagement comes from the couch, not the team: a rival's row says whose team it is with
  their face and their name ("at Jets", a face, "Riley's team"); a game you play carries the bug's controller mark, with its chyron
  dot while a pick is due; the room's talk about a game is a count under its row ("3 messages"), into its thread.
- Rejected: the two-team bug on every row (the team named 17 to 162 times, the list twice as tall); faces alone (many have no
  photo: the name carries who it is, the face is the garnish).
- Rests on: src/new/screens/team-page.tsx (`SchedRow`); docs/design-round/team-page-spec.md, "The game row"; the memory rule
  "faces with names".

## 2026-11-22 · A game's sheet with Play (sports-couch B4)
- Decided by: the user ("Looks good!"), on B4's story https://claude.ai/artifact/BqzTDp21SuBUZ7raWkf7Qx; approved as built, with
  the two kept calls as they are.
- What: the sheet every game row opens is titled by the matchup and leads with the couch's games already on it; when one is the
  chosen kind, Join it is the one yellow (under its row) and Start another is outlined, so a duplicate is never the default. Play
  is four one-game tiles (Pick'em chosen; "Pick a side" in a rivalry) and one decision with its lock and undo words; Go bigger
  (series, the team's season, this week) and More options below. After kickoff: the score through hiding, the couch's games on it,
  the thread. Solo: Start a couch is the yellow.
- Kept: the day alone under the title (the time stays in the scorebug); the line in ESPN's short form ("NYG by 3").
- Rests on: src/new/sports/team.tsx (`GameView`), src/new/sports/game-bug.tsx; docs/design-round/game-sheet-spec.md, -first-view.md,
  -shape.md, -check.md; docs/PLAN-sports-couch.md, B4's build notes.

## 2026-11-22 · Add a show or team: search (sports-couch B3)
- Decided by: Claude, on the user's "Continue" after B3's story https://claude.ai/artifact/1ocBH869YU9C7LfigoRE7s, read as taking
  the recommendation and the two kept calls (as at B1's Standings review); open to the user's change.
- What: (1) Event sports' tours (golf, F1, the UFC) are listed in search with no action and "Their own pages and games come later"
  said once; no Follow until event sports have a page (the no-interim-builds rule). (2) A team the words name outranks a TV listing
  ("bear": the Bears' card, The Bear first among shows under it); a show here always outranks a team. (3) Search's card has no panel
  of its own (the sheet is the card colour; the scorebug its only fill).
- Also settled in the check, by the process's rules: one or many of a team's name is the name; sports search fails fast and says so;
  the search sheet holds its height with the field pinned; one form for a game's day in search ("Thu, Nov 26"); first run's matchup
  Pick picks both teams.
- Rests on: src/new/sports/search.tsx, src/lib/sports/search-rank.ts, src/new/watching/sheets.tsx (`AddShowSheet`),
  src/new/welcome/first-run.tsx; docs/design-round/search-spec.md, -first-view.md, -shape.md, -check.md; docs/PLAN-sports-couch.md,
  B3's build notes.

## 2026-11-22 · Rivalries (sports-couch C1)
- Decided by: the user ("I agree with all"), on C1's story https://claude.ai/artifact/7nq5aqBuq4o2Eh5YnsfAt7; approved as built, with
  the three recommendations.
- What: when two couch members' teams meet, This week's card is the game: one Winner and margin game a meeting, started by the first
  tap; the two fans make calls (the first fan's call is the challenge: one push to the other fan, the only push); anyone else picks a
  side in one tap, public as picked; margins hidden until kickoff; the result in names ("Andrew called it") over the pair's record.
  (1) Anyone may add a margin, and the closest of all scores the point; the duel's headline compares the two fans alone. (2) The
  record across seasons waits for a second season: built when the NFL's 2027 season starts (September), from the follows' dates.
  (3) The decided push is BACKLOG 217's, built once for every sports game, not a rivalry one-off.
- Also settled in the check, by the process's rules: a picked side makes the margin optional (never a move); one yellow a page (the
  move strip's, else the first card you're a fan in); this week's cards on now, then next, then the last played (a final stays).
- Rests on: src/new/sports/rivalry.tsx, src/lib/sports/rivalry.ts, src/lib/server/sports/rivalry.ts; docs/design-round/rivalry-spec.md,
  -first-view.md, -shape.md, -check.md; docs/PLAN-sports-couch.md, C1's build notes; BACKLOG 255.

## 2026-11-23 · The lone fan (sports-couch C2)
- Decided by: the user ("I'll go with your recs"), on C2's story https://claude.ai/artifact/QXySaFvezheqFjLXPKY6zS; approved as built,
  with the recommendation.
- What: when a couch member's team plays a team nobody on the couch follows (not a rivalry), the fan calls it in one tap on This week's
  calls; anyone else backs or fades the call in one tap, public as picked; no push. One Pick'em a game, started by the call. A fan's
  calls keep a won–lost record (rivalry calls count too); the team's page carries the fan card (whose team, since when, the record, a
  tick a game, the couch on their calls), the call row under the scorebug, and the couch's games on the team's next game. I'm watching
  on a game's sheet puts your face on that game for your couch while it's on (only when sharing When I'm watching). (1) A call stands
  once anyone backs or fades it (backs are stored as a team: a moved call would turn them over). (2) Play the next game keeps its
  yellow on the team's page once the fan has called (as built).
- Also settled in the check, by the process's rules: a wrong call's tick a muted fill (open is the hollow outline); the team page's row
  without the record; "1 backs · 2 fade"; a long name leaves the Back/Fade buttons; a call's or rivalry's game named once on the game
  sheet with its card's action. Fixed for C1 too: joining a game of public picks no longer pushes "New league member".
- Rests on: src/new/sports/fan-call.tsx, src/lib/sports/fan-call.ts, src/lib/server/sports/calls.ts, watching.ts (migration 0451);
  docs/design-round/lone-fan-spec.md, -first-view.md, -shape.md, -check.md; docs/PLAN-sports-couch.md, C2's build notes; BACKLOG 256.

## 2026-11-23 · The victory lap (sports-couch C3)
- Decided by: the user ("Agree with recs"), on C3's story https://claude.ai/artifact/9vvuad5i6GPUmx9jxzTK48; approved as built, with both
  recommendations.
- What: when a couch member's team wins, each of its fans on the couch gets one prompt (This week's lap card under the move strip, and the
  game's sheet once final), open until the team plays again: a GIF (the picker starting on "<team> win") and an optional line, posted in
  two taps to the game's thread in the league's room and to the hub's On the couch, wearing the final that earned it. Not this time ends it
  on every phone (the sheet keeps a quiet link). Nothing of a lap, the prompt included, for anyone hiding scores until they've shown the
  game. Nothing for the losing fan. (1) No push for a lap (a moment found, not a buzz after every win). (2) "You called it" stays on both
  the lap card and the call row below it (the fan's moment and the couch's call each stand alone).
- Also settled in the check, by the process's rules: the card is never yellow (the ink button) and at most 120 px; the sheet's ask sits
  flush with no score (the bug says it); one lap language (the tag over the result) in the room, the feed, the sheet and the preview.
- Rests on: src/new/sports/lap.tsx, src/lib/server/sports/laps.ts (migration 0452); docs/design-round/victory-lap-spec.md, -first-view.md,
  -shape.md, -check.md; docs/PLAN-sports-couch.md, C3's build notes; BACKLOG 257.

## 2026-11-23 · Solo (sports-couch C4)
- Decided by: the user ("Looks good"), on C4's story https://claude.ai/artifact/GS383SzAf6scVnf1mRkjXL; approved as built, with both
  recommendations.
- What: a fan on no couch plays his own games (leagues.solo 'own': no couch made around them, nobody told, nobody joins). He calls his
  team's next game in one tap on its page or This week (the first call starts one standing game, "Lions calls"; each week asks again;
  changeable until kickoff; a record with a tick a game; the move says "Call the Lions game"). Anyone following a team calls the season
  ("Where do they finish?": a stepper whose figure is the season's record, drawn as a bar; shown with the record it was made at; "Spot on"
  or "Off by 1" at the end). "A draft of Lions players" opens Start a game on the draft with three computer players; Start a game runs
  with no couch for a sport. (1) The couch seeing each other's season calls is its own small step later (BACKLOG 258 d). (2) A season
  call can change until the team's next game starts, then it's pinned (the engine's lock).
- Also settled in the check, by the process's rules: no fan band before the first call; the band says "Your calls on the Lions" (not
  "Your team"); the season row asks the question rather than repeating the record; nothing of a record for anyone hiding scores; the
  season row and More never yellow.
- Rests on: src/lib/sports/own-calls.ts, src/lib/server/sports/own.ts, src/new/sports/season-call.tsx (migration 0453; the engine's
  `final:wins` settle and a number `within`); docs/design-round/solo-fan-spec.md, -first-view.md, -shape.md, -check.md;
  docs/PLAN-sports-couch.md, C4's build notes; BACKLOG 258.

## 2026-11-22 · Admin, Round 1: the structure drawn for review (defaults until the user answers)
- Decided by: the agent's defaults, for the user's review in Round 1's screenshot story.
- What: Admin home and six sections, the owner's own groups (Research bot; Shows and seasons; People and sign-ups; Couches and
  games; Reports; Site settings), with Rulebooks inside Shows and seasons; admin's own mark on every admin page and on every bar
  it lays over the app; a game's settings read-only on admin, changed in its own Manage this game under an admin bar; admin never
  uses "Manage" for its own controls (a season's parts are its Setup); a split's two answers shown with equal weight, neither
  preselected.
- Why: six rows match the direction's six groups and keep the library (a few visits a season) off the home; "Manage" is the
  maker's word since settings Round 3a, so admin using it would blur the line the direction draws; one settings editor can't
  drift from another; a louder answer would steer the decision it's asking for.
- Rejected: §6's seven rows (a library row on the home); "Manage season" (the audit's rename); an admin copy of every game setting.
- Rests on: docs/design-round/admin-r1-spec.md; admin-audit.md §6 and §7.

## 2026-11-22 · Admin, Round 1's check: PFD 73 (today 48), Impeccable 28/40; one batch fixed
- Decided by: the design process (DESIGN-PROCESS.md: one check, one batch of fixes), for the user's review in the story.
- What: the batch in docs/design-round/admin-r1-check.md: one needs-you list (a section page's yellow is on Admin home too); the
  header's two shapes (ADMIN spelled out on Admin home; Back's whole label and the clapperboard elsewhere); an unwatched split that
  can be put off without showing names; quoted evidence in each answer; no gold in admin; "Preview the app" for the tool that
  offers a player's or a Commissioner's view; consequence lines kept, descriptive subtitles cut.
- Why: the three reviewers' findings, each inside its own question (PFD on what's noticed first and how much; Impeccable on the
  look and the words).
- Rests on: docs/design-round/admin-r1-check.md.

## 2026-11-23 · The episode write-up on Tonight: "In this episode" (look B) with a 45-character headline
- Decided by: the user ("Let's do B. I think it not only looks the best, but it's the lightest weight. I love the headline";
  "Make sure the headline has a stated character limit"), on the stories https://claude.ai/artifact/DVvqZf4rPqJqxi5Aop41xb and
  https://claude.ai/artifact/PHncgS4a9MKWFuQjAjZUr7; "Commit and push".
- What: Last time shows the episode's write-up under who left, as the stat plate's sibling. That's a raised panel with the
  "In this {episode}" tag, the AI's headline in 18 px caps, and the write-up under it (quiet and two lines under a headline, three
  alone), with "… more" opening it in place. A headline is at most 45 characters (recap-text.ts HEADLINE_MAX: one line on an
  ordinary phone, two at 320). The recap search writes one with each new write-up; production's 25 get theirs once, from their
  own words (scripts/headlines-once.js). The panel shows only when the write-up names someone who left, and the headline only
  when it agrees too (namesAnyone, headlineAgrees). The reveal never shows the headline.
- Why: Tonight answers "what happened last episode", and nothing on it said what the episode was. The first, plain version read
  flat ("nothing grabbing the users attention").
- Rests on: docs/design-round/tonight-writeup-spec.md, -first-view.md, -shape.md, -check.md, -bolder.md; migration 0456;
  BACKLOG 259-261.

## 2026-11-23 · Every show gets write-ups and headlines; in the reveal, after the vote
- Decided by: the user, after "I don't see any headline for survivor?": "Automatic and fill S51 now. All shows should have
  summaries. The challenge, traitors, survivor etc, I think even sports"; for the reveal, "Summary after the vote".
- What: the bot research clock asks for the write-up and headline of the newest aired episodes (up to 10) of every season someone
  follows or plays, two hours after each ends, as its last job of a call. It waits 6 hours before asking about the same episode
  again, a day if the last ask found none (episode-recaps.ts runDueRecaps, recapsNextAt). Survivor 51's aired episodes are filled
  at once. In the reveal, "In this episode" plays after the vote cards when someone left; it stays first when nobody did.
- Why: write-ups were asked only for a show nobody plays, so Survivor, the couch's main show, never had one. A write-up names
  who went home, so before the vote cards it gave the boot away.
- Rests on: docs/design-round/tonight-writeup-bolder.md, "Every show".

## 2026-11-23 · Write-ups and headlines say who left and how, never the vote count
- Decided by: the user ("Go ahead"), on Claude's recommendation after three AI asks gave Survivor 51's Ep 1 three counts (6-2,
  5-3, 2-1).
- What: a show's write-ups and headlines lose their vote tallies where they're read (recap-text.ts withoutTallies, asShown in
  season-episodes.ts: Tonight, Episodes, the reveal). The saved text keeps them for when they can be checked. The recap search is
  told to leave them out. A sport keeps its score.
- Why: nothing checks the AI's counts against the results, and nobody can correct one yet (BACKLOG 259, next).

## 2026-11-26 · Casual first: the interview's seventeen answers are decisions
- Decided by: the user, in the interview of 2026-11-26 (docs/PLAN-casual-first.md, "The interview's answers").
- What: following stays and feeds the scores strip; a team opens its schedule, and a series is easy to start; the schedule copies
  the sport's own sites; a league's first view is your to-dos, your teams' games, the couch's teams' games, then every team in its
  divisions; only sports pages change shape; rivalries, fan calls, victory laps and the season call become suggestions on the
  league's page; nothing is removed, short games go first and the season-long lineup league last; one Start watching button with
  everyone's picks, the score-along, reactions and bingo; community scoring shared, one tap counts, overridden by the bot; the
  score-along by moment, then cast; a game on an aired episode only for people behind; everyone's picks and records and bests up
  front; the Outlast timeline paused; show stats in the show's own words; Round 1 is sports as shows.
- Why: the user's notes of 2026-11-26: "above all else, our app is casual player easy to navigate and understand."
- Rests on: docs/PLAN-casual-first.md.

## 2026-11-27 · Round 1's structure drawn for review (defaults until the user answers)
- Decided by: Claude (Intent's page spec), defaults until the user answers its three open questions.
- What: a league's tabs are This week · Schedule · Games · Chat (Scores and Standings fold in); one game card (two rows, a pill a
  side) everywhere; a call is a one-game Pick'em started or joined in a tap; a team opens its schedule; a daily team's schedule is
  a Sunday-to-Saturday calendar with series bands over a list; Start a game's lengths come from the sport's calendar, shortest
  first, with the season-long league last and never pushed.
- Why: research at 390 (MLB.com, NFL.com, a team's site, Kalshi, Yahoo); the brief's "fewer kinds of things".
- Rejected: a calendar alone on a phone (MLB.com itself redirects phones to a list); odds in the pills (points aren't money).
- Rests on: docs/design-round/casual-r1-spec.md.

## 2026-11-27 · Round 1's craft is B, Lower Third live: motion that carries data
- Decided by: the user, on the story: "i think the dopamine wins of B outweigh the 2 points less on the critique".
- What: the sports pages use variant B (docs/design-round/casual-r1-shape.md): the field on the live card, the call's fill from the
  finger with your face popping into the split, series stripes drawing in with a shimmer on the chosen one, each length drawn to
  scale in Start a game, the score ticking in; one thing moving at rest (the LIVE dot); entrances on 180/320/600 ms; the end state
  at once under reduced motion.
- Why: the small wins of motion matter more to a casual player than PFD's 70 against A's 72.
- Rejected: A with three of B's moments (the design review's and Claude's recommendation).
- Rests on: https://claude.ai/artifact/BDYDrDs5Y4BG8EgDsfFxj9; docs/design-round/casual-r1-check.md.

## 2026-11-27 · Round 1b drawn for review: one Make sheet, and a sheet with Stats a tap away (defaults until the user answers)
- Decided by: Claude (Intent's spec), defaults until the user answers its open question.
- What: Start a game is one Make sheet (how long, whose players, the game as moving miniatures, a preview, Start and make my picks,
  posted to the league's room with a link); a sheet goes one question at a time with your picks fixed at the bottom; a Pick · Stats
  switch opens Stats on the question's stat, any stat a chip away, picks from rings on rows that answer the question or from a
  player's card, the place kept on both sides; the same parts on a show with its own stats.
- Why: research of 2026-11-27 (.ui-atlas/stories/casual-r1b/research/): the first pick creates the game (PrizePicks, Pick6,
  Kalshi, Polymarket); a fixed slip (every pick app); a stats overlay opened on the question's stat (Kalshi's Season Leaders).
- Rejected: a step-by-step wizard (today's Step 1 of 3); stats as a separate page that loses your place; a list of questions
  (the research's norm), since the user described one at a time: asked as the open question.
- Rests on: docs/design-round/casual-r1b-spec.md, -first-view.md, -shape.md, -check.md.

## 2026-11-27 · Rounds 1 and 1b checked against the engine: nothing infeasible; five parts made data-driven
- Decided by: Claude, on the user's ask ("make sure these designs take into consideration the engine and the structure of shows
  and sports"); the parts below are defaults until the user reviews them.
- What: a show's stats chips are its own segments and twists (moments' `during` and sources), never one show's words; a yes/no
  moment about the episode shows as its track record (a dot an episode), a moment of someone's as a leaderboard; the cast groups by
  its groups, else its main property, else nothing; "Who goes home?" opens Stats on the moments tagged danger; talk and scripted
  questions say who answers them. Sports keep their own code for chips and the live card.
- Why: two code audits (docs/design-round/casual-r1c-feasibility.md); rulebook kinds competition, series (reality or scripted),
  talk, and the library's rulebooks differ in every block.
- Rests on: docs/design-round/casual-r1c-feasibility.md; https://claude.ai/artifact/Lzvds3GUAmVQZ2tYA9caoq.

## 2026-11-27 · Community scoring is a live draft score; research stays final
- Decided by: the user: "the idea of community scoring is just the ability for a score to be tracked live on reality and
  competition shows. The watch now button on tonight tab will offer a number of things including drafting a score so you can tell
  where you are in the standings, the research will still be the final say... It'll also be able to update others live. You see
  others results come in as your own (maybe a small indicator that it was community pulled) then the user has the ability to
  remove that. The streaming results are editable, they pop in as the show goes on, if the same result is added (for instance the
  immunity challenge winner) they won't double up, we just have to decide the timestamp it belongs."
- What: a provisional layer in front of research for reality and competition shows, from Start watching: results added as the
  couch watches, shared live as your own with a community mark, editable, removable from your own view, one result however many
  add it, placed at the episode time it belongs to (so someone behind gets it at that moment); it drafts the standings; research's
  results replace it. More weight for the community only perhaps one day, with more users.
- Replaces: the interview's "one tap counts... anyone can dispute" reading (answers 10-11) and the backend plan's "the couch answers
  a question" step, now split: 3.7 community scoring, 3.8 the couch answering questions research can't (not asked).
- Open: B1 (the timestamp: rec. the first tap's episode time, moved to the median of agreeing taps once three agree), B1b (two
  different answers), B2, B4 (PLAN-casual-first.md).
- Rests on: docs/PLAN-casual-first.md Part B; docs/PLAN-casual-backend.md 3.7.

## 2026-11-27 · Community scoring: a result goes at the later time, and arrives covered until tapped
- Decided by: the user: "We'd have to have a spoiler prevention for the live community scoring so I'd lean towards the later one.
  And the ones that come in can be revealed with a tap."
- What: a shared result belongs at the latest episode time of the taps that agree on it (never before its moment); a community
  result reaches each person covered and shows on a tap, remembered per person.
- Rejected: the first tap's time moved to the median of agreeing taps (Claude's recommendation): an early tap could show a result
  before its moment.
- Open: B1b (two different answers), B2, B4; whether talk shows get a couch-answered sheet (PLAN-casual-backend.md 3.8).
- Rests on: docs/PLAN-casual-first.md Part B; docs/PLAN-casual-backend.md 3.7.

## 2026-11-27 · Community scoring: a result that differs asks the last one "Which is right?"
- Decided by: the user: "The person who answers last can be prompted 'which is right?' In the off chance they accidentally
  answered wrong."
- What: adding a result that differs from one already in for the same moment (Jelly for immunity when Eric is in) asks the one
  answering last which is right, showing both; choosing the other joins it.
- Rejected: silently showing the answer more people gave (Claude's recommendation), which stays only as the rule when someone
  keeps their own.
- Rests on: docs/PLAN-casual-first.md Part B (B1b); docs/PLAN-casual-backend.md 3.7.

## 2026-11-27 · Community scoring: the most recent confirmed answer shows; couch-determined results tabled
- Decided by: the user: "Let's say 2 people answer one way and the third answers differently. We'll still take the most recent
  confirmed because everyone knows the early/live results are provisional. We should table the couch determined results later,
  because research should be able to answer it. Otherwise we'd copy an established pattern which we don't have yet."
- What: after "Which is right?", an answer confirmed last is the one that shows, even against a majority; research settles. The
  couch answering questions research can't (a talk show's couch moments) is tabled: sheets ask what research can answer.
- Rejected: the answer more people gave (Claude's recommendation); a couch-settled question type (the feasibility page's Build).
- Rests on: docs/PLAN-casual-first.md Part B; docs/PLAN-casual-backend.md 3.7, 3.8; docs/design-round/casual-r1c-feasibility.md.

## 2026-11-27 · Research answers every question; the couch only when research can't (answer or discard)
- Decided by: the user: "Again everything should be answered via research. Game that have obscure questions are later asked in
  the research. If it can't be answered, yes that's when we'll have to pose the question to the couch to answer or disgard."
- What: a game's question on a moment research doesn't ask yet becomes a season's added moment research asks each episode; a
  question research still can't answer after final results goes to the game's couch, who answer it or discard it (scored for
  nobody). Replaces the same day's "tabled": the couch's part is a fallback, never first.
- Open: who on the couch decides, and how long it waits.
- Rests on: docs/PLAN-casual-first.md Part B; docs/PLAN-casual-backend.md 3.8; src/lib/server/added-moments.ts, desk-inbox.ts.

## 2026-11-27 · The couch's fallback: anyone in the game answers; it waits until the next episode airs
- Decided by: the user ("Agree with both recs").
- What: a question research couldn't answer after final results goes to everyone in the game; anyone answers it, with "Which is
  right?" and the most recent confirmed answer counting; if nobody answers by the next episode's airing, it's discarded (scored
  for nobody).
- Rests on: docs/PLAN-casual-backend.md 3.8; docs/PLAN-casual-first.md Part B.

## 2026-11-27 · Round 2's live view drawn for review (defaults until the user answers)
- Decided by: Claude (Intent's spec, PFD's requirements, Impeccable's shape and craft B), after one check.
- What: Tonight's one Start watching; a start sheet with one decision (your picks lock; Streaming or TV as one line; Start, or
  Start at your friends' time); the live view led by your draft place in your first game, the other games on one line, a feed at
  episode times, Score it at the thumb (segment, then who, from the rulebook), a friend's result covered until tapped, "Which is
  right?" with equal answers, Picks, Reactions and Bingo as tabs, and an end that leads with the night's best result. The spoiler
  rule: a number moves only from a result you can see uncovered and settled.
- Why: the user's request and community scoring's rules (Part B); research of live fantasy, second-screen and crowd-sourced apps
  (Sofascore's "awaiting confirmation" closest).
- Rests on: docs/design-round/casual-r2-spec.md, -first-view.md, -check.md.

## 2026-11-27 · Round 2's ways in: live (from 10 minutes early), behind, catching up, plus fell behind and partway
- Decided by: the user named live, behind and catching up; Claude (default) added fell behind live and Set where you are, and left rewatching (Episodes tab) and too early outside the live view
- Why: each is a different clock or a different results source; live shares the airing's clock (ads included), behind and catching up run their own; catching up shows research's final results, nothing to score
- Rejected: one clock for everyone (a streamer's minute and the airing's differ by the ads, so a shared stamp spoils one way)
- Rests on: docs/design-round/casual-r2-spec.md "The ways in"; PLAN-casual-backend.md 3.7 "Two clocks"

## 2026-11-27 · Setting your place: type the number on your player's seek bar, like a timer
- Decided by: Claude (default), after the user's direction that a player with ads shows a timestamp on its seek bar, and asked for the most intuitive, least cluttered way
- Why: every player prints elapsed time at the left of its bar and people trust it; typing four digits beats any other entry while watching; one fix (tap the clock, type) covers every drift; the start sheet drops its streaming-or-recorded question
- Rejected: audio fingerprinting (needs each episode's audio from a paid service); a wheel picker (slow, fiddly); syncing to the title card (no per-episode times); asking whether the bar counts ads (the app treats own-clock time as ad-free, so results are always late, never early)
- Rests on: docs/design-round/casual-r2-spec.md "Setting your place"; casual-r2-check.md; second-screen sync research (Gracenote's audio API; manual sync as the basic option)

## 2026-11-27 · A covered result is a fake blur: the same for every result, naming nothing
- Decided by: the user ("The category could be a spoiler depending on the moment. Best to do a fake blur (completely illegible)")
- Why: a cover saying "Tribal" or "An advantage" tells you something happened; a real blur of real content can leak by length or colour
- Rejected: covers naming the moment (Discord's spoiler bar with a label); blurring the real line
- Rests on: docs/design-round/casual-r2-spec.md (research section); the mock's GHOST cover

## 2026-11-27 · The live view uncluttered: five things in the first view
- Decided by: Claude (default), on the user's "Getting cluttered take a fresh pass at the design given all our requirements"
- Why: fourteen things competed in Round 2's first view; every requirement keeps a place a tap away or folded into another
- Rejected: tabs (Picks is a tap on your game, Reactions by Score it, Bingo a game card); the five-row table in the first view (a race strip instead); four permanent Score it buttons (one, naming the next moment); the other games' line (cards you swipe)
- Rests on: docs/design-round/casual-r2b-spec.md; casual-r2b-check.md

## 2026-11-27 · The game card's leaderboard is a chart of the night: a line per player, a step per result
- Decided by: Claude (default), on the user's "the game leaderboard graphics are very uninspired ... data driven, graphical, beautiful, modern, and dopamine inducing"
- Why: it answers who leads, where you are and how it happened in one look; each result is a step you watch draw itself; the family is Kalshi's price line and a cricket worm
- Rejected: the dot strip (where, not how); a bar-chart race (where and how much, not how); steps at clock time (the newest result had no room to draw)
- Rests on: docs/design-round/casual-r2b-check.md (the chart's check); .impeccable/mocks/casual-r2b/worm.part

## 2026-11-27 · Leaderboard options for the game card: Ladder, Elevator, Podium (the chart of the night set aside)
- Decided by: the user rejected the chart ("Not the best redesign. Give me several options"); the options are Claude's, the pick is the user's
- Why: a scoring moment must animate, you must be easy to find, and it must work from 1 player to a dozen and more; solo ranks you among your own nights
- Rejected: the chart of the night (spaghetti at 14; you are one line among many); the dot strip (uninspired)
- Rests on: .impeccable/mocks/casual-r2c/ (study.js, study.css); the story https://claude.ai/artifact/76dpS5n5z8RTrrnq4wQiUV

## 2026-11-27 · The game card's leaderboard is the Elevator with bars
- Decided by: the user ("I like B overall, I just wish it had A's bars")
- Why: you are held in the middle on the yellow plate at any size (1 to 14 and more); the people you pass stream down past you; the bars say how far apart everyone is; solo ranks you among your own nights
- Rejected: the Ladder alone (long in big leagues); the Podium (hides most of a big league); the chart of the night
- Rests on: .impeccable/mocks/casual-r2c/ (blend in study.js, its block in study.css); check reports .ui-atlas/stories/casual-r2c/check/; the story https://claude.ai/artifact/76dpS5n5z8RTrrnq4wQiUV

## 2026-11-27 · The leaderboard's moment runs move, bar, number, landing; other players move in their own rows, quieter
- Decided by: the user ("the move in the leaderboard before the bar fills up"; "the numbers should move afterwards too ... oh I moved up the leaderboard..how much"; "what other players moving looks like")
- Why: the move is the surprise, the bar and the number are the "how much"; someone else's move is theirs (no chyron, no yellow); a lead change off your window shows in the pinned leader row
- Rests on: .impeccable/mocks/casual-r2c/ (blend; scenarios down, other14, other3)

## 2026-11-27 · Score it is one sheet for every shape, either order, with a draft bar
- Decided by: Claude (default), on the user's "a moment not tied to a player, a moment for a player, a variable value ... player first then moment or moment first then player ... moments can have multiple players"
- Why: one canvas (moments above, cast below) lets either order happen without a mode; several people means each tap adds and the sheet stays open; the draft bar shows and removes what was added; every shape's second step (how, order, amount) is on the same sheet
- Rejected: a mode switch between orders; a Done that sends (taps land as they happen); tribe tiles as full fills
- Rests on: docs/design-round/casual-r2d-spec.md; the engine's shapes (rulebook-schema.js, rulebook-moments.js); checks in .ui-atlas/stories/casual-r2d/check/

## 2026-11-27 · Score it is a tap-through: one question per screen, Tribal as one entry
- Decided by: Claude (default), on the user's "every tap meaningful and intuitive ... no one is going to score something if they can't quickly tap through"
- Why: a tap that answers one question is never wasted or ambiguous; only possible answers show, big; Tribal's votes lead straight to who's out (the most-voted lit) and land as one toast, so "got votes" and "voted out" are never asked separately
- Rejected: the one sheet of Round 2d (everything at once; a tap meant different things); a "how did he leave" step at Tribal (voted out is the default there; quit and medevac are "Left the game")
- Rests on: docs/design-round/casual-r2e-spec.md; checks in .ui-atlas/stories/casual-r2e/check/ (PFD 73 vs the one sheet's 56; Impeccable 27/40)

## 2026-11-27 · Score it is universal: a dozen answer types, each tile drawing the screen it opens
- Decided by: Claude (default), on the user's "remember how universal this needs to be ... the Challenge, Amazing Race, Big Brother, SNL ... use informative graphics"
- Why: every show's moments reduce to a dozen answer types (pick one, any, 2, a count, +1 here, votes then out, one of two, a team, the one on a team who did it, in order, who or didn't, who then whom, a tribe); a miniature of the next screen on each tile makes the tap predictable; the show's segments as quiet tabs say where we are; teams of two are one tile, split in two for the Roadblock
- Rejected: moment icons as the tile's mark (they competed with what the tap asks); a progress rail (read as a progress bar, ticked by airing not scoring); a yes/no step before the Veto's who (one screen with "Didn't use it")
- Rests on: docs/design-round/casual-r2f-spec.md; the Amazing Race, SNL and Challenge rulebooks; Big Brother from the show (no rulebook yet); checks in .ui-atlas/stories/casual-r2f/check/

## 2026-11-27 · The joined live view: the board moves first, then the toast; no header chyron
- Decided by: Claude (default), from the whole-screen check (backlog 269)
- Why: at the scoring moment the chyron, the toast and the board all moved at once and the chyron hid close and pause; the toast already says what scored
- Rejected: Undo on both the line and the toast (kept on the toast)
- Rests on: .ui-atlas/stories/casual-r2g/check/check.md; mock .impeccable/mocks/casual-r2g/

## 2026-11-27 · The other game cards: each game's own picture, one "you" rule
- Decided by: Claude (default), backlog 270
- Why: each game ranks by something different (a streak; a team's total; tonight's card and the season's lines), so each card draws that thing, while you stay on the yellow plate and others move in their own rows
- Rejected: the Lineup's bars on every card (a streak and a team aren't totals); Bingo's season rank leading over tonight's card
- Rests on: src/lib/game/game-spec/schema.js presets; sequence/index.js; bingo.ts; .ui-atlas/stories/casual-r2g/check/games.md

## 2026-11-28 · The game cards use words any show can use, and hold any size of game
- Decided by: the user ("at Tribal tonight is too show specific"; "someone could be on a 12 episode streak")
- Why: a card says "at risk", the engine's set a result changes, never one show's word for it. The streak is one track the same width for everyone with a segment per pick, so 3 to 30 episodes fit at 390. Any number of players gets the Elevator's held window with the leader pinned. Outlast's faces overlap to fit and a big team's out ones fold into one grey count. Bingo shows the couch's cards up to four, else the three nearest a line and how many more
- Rejected: a chain of links (12 already overflowed the row); a streak bar scaled to the couch's longest streak (it jumps when the leader's grows); naming the show's own word for at risk on the card
- Rests on: game-spec/schema.js presets (survival-pool rank by streak, outlast draft each, weekly-bingo); bingo.ts (always 3x3); story https://claude.ai/artifact/GdQDTC3DP3j8VHETkQLEi1

## 2026-11-28 · Survival Pool by tonight's picks; no "at risk"; the Weekly Lineup as a matchup
- Decided by: the user ("can't see cast member names"; "at risk tonight doesn't always apply to every show"; lineup "inspiration from fantasy football style apps comparing others lineup")
- Why: Survival Pool rows are the castaways picked tonight, named, with the couch's streak chips on them; a pick that goes out breaks every streak on it at once; streaks grow at the episode's end (the engine's survive: staysIn). The Lineup card is a rail of the couch in place order with totals, then your three against one person's three (default: the one you're chasing; tap to switch), each column sorted by tonight's points, then each bench. A pick is in or out; no at-risk state on any card. Check: PFD 66, Impeccable 25/40, one batch
- Rejected: the streak track per person (names didn't fit); pairing castaways by slot order (reads as a head-to-head that doesn't exist)
- Open: which leads the Lineup card, the matchup or the Elevator (approved earlier); a solo game's comparison; Outlast still shows faces only
- Rests on: story https://claude.ai/artifact/WmBVJEHxP9wZtfXxejem3p; check .ui-atlas/stories/casual-r2h/check.md

## 2026-11-28 · The Weekly Lineup card is the Elevator and the matchup in one
- Decided by: the user asked for the combination ("can we not do a combination of the two?"); the layout is the agent's, awaiting the user's review
- Why: the Elevator shows where you stand and how you moved; the matchup shows what everyone's castaways are doing. The Elevator's rows also pick who you're compared with (outlined, tagged VS; tap any row), so the matchup's chip row and You-vs-them bar went: they repeated the Elevator's places, totals and bars
- Rejected: the matchup alone (places shrank to a chip row); the Elevator alone (no castaways); a five-row Elevator (too tall above the matchup, so three rows held on you, with the leader and anyone compared pinned when out of view)
- Rests on: .impeccable/mocks/casual-r2g/games3.part.js; .ui-atlas/stories/casual-r2i (story https://claude.ai/artifact/LpRKCERLeBujmDxqdb17D5)

## 2026-11-28 · Folded, the Weekly Lineup card hides the leaderboard and keeps the lineups; head to head shows each person's own matchup
- Decided by: the user ("we fold away the leaderboard"; a tap compares with you; in a 1v1 game a tap shows their matchup, not against you)
- Why: the place line above the lineups is the fold (▾ opens the leaderboard under it, so nothing above moves); each side's total tonight heads its column, since the leaderboard's totals are hidden when folded. Head to head ranks by record, which changes only when the episode ends, so its rows don't move tonight; the place line says how your matchup stands ("Beating Jordan by 0.5"), and a tap on your own row brings yours back
- Rejected: folding to the leaderboard alone (the first reading, overturned by the user)
- Rests on: .impeccable/mocks/casual-r2g/games3.part.js (o.folded, o.h2h, o.view); story https://claude.ai/artifact/LpRKCERLeBujmDxqdb17D5 v3

## 2026-11-28 · Outlast uses the Weekly Lineup's card, named; every game card has a version for playing alone
- Decided by: the user asked for today's leftovers (the solo Lineup, Outlast with names); the designs are the agent's, awaiting review
- Why: one card shape for team games (place line that folds, a leaderboard that picks who you're compared with, two named columns) so a couch learns it once. Outlast's columns hold the castaways still in (worth and tribe), those out on a line below; a boot shows +1 on each, never an outline on all. Alone: the Lineup's leaderboard is your own nights and tonight is compared with your best; the Pool is your run and every pick by name (the earliest folded past eight); Outlast is your team; Bingo drops the couch's cards
- Rejected: faces-only Outlast rows (names unreadable, the user's verdict on the Pool); a solo Lineup with no comparison (nothing to read your night against); solo head to head (it needs an opponent)
- Rests on: .impeccable/mocks/casual-r2g/games4.part.js; story .ui-atlas/stories/casual-r2j

## 2026-11-28 · The ways in and the end of the episode use the live view's look (backlog 271)
- Decided by: the agent, awaiting the user's review (the user: "Continue here 271")
- Why: Tonight leads with the episode and one yellow Start watching, then your games named as their cards name them (picks, place going in), with a lock only where picks lock (the Lineup, the Pool; never "3 games"). The start sheet shows only what locks, so it no longer asks how you're watching (the bar's number says it). Falling behind live is one line above your games (Back to live / Stay here); a sync folds the Lineup to "All level until you reveal"; catching up marks cards Final with React at the thumb. The end is your night, a line a game, then Reveal Episode 6 across all your games
- Rejected: dropping the start sheet for a one-tap start (the lock is the honour moment; the sheet stays, shorter); redrawing the sync keypad (approved in Round 2, kept)
- Rests on: .impeccable/mocks/casual-r2g/ways.part.js; story .ui-atlas/stories/casual-r2k

## 2026-11-28 · Catching up has a results-only way: Show the results, and Watched some already? up to an episode
- Decided by: the user asked for every way people catch up ("they already watched, so they want to reveal the results"); the layout is the agent's, awaiting review
- Why: behind by one, Already watched it? Show the results sits under Start watching (also for skipping it); behind by several, Watched some already? ticks every episode up to the last one seen, then each episode's results come in turn (the app's one-at-a-time, with Up to…), Final, a recap a tap away, skippable to the latest; the rest are watched here with the clock. Partway on TV stays Set where you are
- A pick never made for an episode already seen (the user, 2026-11-28: casual first, honour-based by default): pick who you would have, on your honour, marked to the couch as picked after it aired; skipping it is a miss. A game set to strict (pace 'strict', settings.lockAtAir) has no late pick: it says so and counts a miss
- Rests on: .impeccable/mocks/casual-r2g/ways.part.js (upToSheet, epResults, missingPick); story .ui-atlas/stories/casual-r2k v2

## 2026-11-28 · Score it's undrawn pieces (backlog 272)
- Decided by: the agent, awaiting the user's review (the user: "272 now")
- Why: a result is changed where it's seen: its feed line (or its checked moment in Score it) opens Change, Another won too, Change the time, Remove (yours, off the draft for everyone); a friend's opens Not what I saw (to Which is right?) or Hide it for me. Which is right? also ends a tap-through when your last tap meets a different answer. Big Brother's Veto asks who was saved (or She didn't use it), then the replacement, saying who can't be named. Starting with a person or a team, tiles say what the tap does now (saves now, with whom). A finishing order saves each place at its own time. With no connection a result is yours at once, marked Not sent, kept on the phone and sent when back
- Rejected: a separate edit screen for results (the line and the chip are where people look); hiding ineligible nominees without saying why
- Rests on: .impeccable/mocks/casual-r2g/score.part.js; story .ui-atlas/stories/casual-r2l

## 2026-11-28 · Score it's undrawn pieces: approach B, without the swipes
- Decided by: the user ("B everywhere except the less obvious swipe actions")
- Why: fast entry. The picker is the editor: tap any result to reopen the screen it was made on, yours lit (tap another to change, a second to add, yours again to take it off), a friend's marked with their face (tap who you saw and it lands beside theirs as one split line, settled by a tap on either side or by research; Hide Jordan's for me under it). A disagreement never blocks. Big Brother's Veto and replacement share one screen; who and what share one screen, either first; a finishing order is In and Still racing; with no connection the line says sending and sends itself
- Rejected: approach A (menus of actions, a blocking Which is right?, a door to start with a person); swipes to take off or hide (hidden gestures)
- Rests on: .impeccable/mocks/casual-r2g/scoreb.part.js (r- frames); story .ui-atlas/stories/casual-r2l (spec-ab.json)

## 2026-11-28 · Sports during a live game (backlog 273)
- Decided by: the agent, awaiting the user's review (the user: "273 now")
- Why: the same live view, with the game as its clock: score and quarter across the top, the game's progress pinned at each score. This game's call leads the cards (Round 1's two rows, ESPN's chance as underline and as a line through the game, the couch's split), then the season draft (players with tonight's lines) and the week's picks. Nothing to score, so the thumb holds the game's own live call when one opens at a moment (a drive's start: do they score? worth more the earlier), else React. Behind live: tap the last play you saw (the user, 2026-11-08); later plays and calls wait. The final is your game, a line a game; stat corrections Tuesday
- Rejected: a Score it for sports (ESPN's results arrive by themselves); calls made by a host or the couch (the user, 2026-11-08: the game's own)
- Open: which moments open a call per sport (a drive, an at-bat, a possession) is engine work with A15 (BACKLOG 179)
- Rests on: .impeccable/mocks/casual-r2g/sports.part.js (real ESPN data, .ui-atlas/data-snapshot/2026-11-27-live); story .ui-atlas/stories/casual-r2m

## 2026-11-28 · Sports: watching later, starting late, and an easy sync
- Decided by: the agent, on the user's brief ("a night game that you had to sleep ... starting an hour late ... catch-up thru some innings ... an easy way to sync up"); awaiting review
- Why: Watch later hides that game's score for you everywhere until you've watched (sports scores stay on for everyone else). Late, three ways in: from the start (your own clock; plays, calls and the score wait), catch me up then live (the key plays so far, with the score), or set where you are. Syncing matches what your screen shows, never the score: drag the game to it, labelled as a broadcast labels it (quarter and clock with down and distance; inning, outs, runners, batter), with jumps (kickoff, halftime, live), or one tap at a natural break ("Back from the break at 2nd 11:14?"). Your clock lags safely (skipping ads puts you ahead of it), so a sync only moves it on; Skip to live is always there
- Supersedes for syncing: the list of last plays (still the sheet's fallback for a play-by-play-minded fan)
- Then the user (2026-11-28): "Games with clocks can easily be synced up. But sports like baseball need something else. Like first pitch of the inning." So a clock sport types its period and clock (as a show's player bar); baseball picks the next half-inning on your screen and taps at its first pitch, and watching on, each next first pitch is one tap at the thumb. Dragging a timeline and the football break prompt are dropped
- And (the user, 2026-11-28): the clock is not a running clock locally, it's a syncing tool. A game clock stops and starts, so nothing ticks on the phone: the typed clock or the tapped first pitch marks a play, and the plays after it are released at the gaps they had on the broadcast (ESPN's wallclock per play); the top shows the last play's clock. Skipping ads only puts you ahead of the app, never behind
- Open: the engine needs each play's broadcast time (ESPN's wallclock) to run an own clock over a recorded game; part of A15
- Rests on: .impeccable/mocks/casual-r2g/sportsb.part.js; story .ui-atlas/stories/casual-r2m v2

## 2026-11-28 · Reactions, Bingo and the Reddit thread inside the live view (backlog 274, 277)
- Decided by: the agent, awaiting the user's review (the user: "274 now"); the Reddit stream's rules are the user's (BACKLOG 277)
- Why: one line above the thumb carries the room, a reaction at a time at its moment on your clock: the couch's first, the team's game thread between them for sports. After a result of yours it becomes one-tap reactions (four emoji, GIF). A tap opens the room: results or plays as dividers, reactions at their times, what's past your clock waiting, a short composer. Bingo is marked by tapping a square, stamped with your time; a scored moment that matches a square lights it as a suggestion; a friend's BINGO arrives in the line at its moment. The room filters subreddits (the other team's too) and masks swearing
- Rejected: a Reactions tab (the room is a sheet over the live view, so the game stays in sight); reactions inline in the results feed (the feed stays the record of what happened)
- Rests on: .impeccable/mocks/casual-r2g/react.part.js; story .ui-atlas/stories/casual-r2n

## 2026-11-28 · Score it's engine gaps (BACKLOG 275) as opt-in rulebook refinements; eligibility named in the show's words
- Decided by: the agent on the user's "275 engine work now"; the eligibility rule is the user's (2026-11-28, on seeing "only those at risk": "we discussed that earlier ... being hard to gauge universally so we excluded that. make sure we are reading the most up to date UI mocks")
- Why: each gap is a refinement in rulebook-schema.js (picks, replaced, oneMember, onWhom, who, pickedBy) that changes nothing unless a rulebook uses it, so every library and built-in rulebook compiles as before (the golden test) and no league moves. Score it's answer types come from one pure function (formats/rulebook-entry.js entryShapes) built to Round 2f's types and Round 2l's approach B; who can answer is named by tonight's results from earlier segments, in the show's own words ("Whoever was picked at the Nomination Ceremony, less whoever was saved at the Veto Meeting"), never an "at risk" set of ours. Sports sync as a marker: momentAtClock and momentAtHalf on the existing clock (src/lib/sports/clock.ts)
- Found already built: head to head for a show's lineup (rank.by matchups); a late pick on your honour, marked (lateWindow, ep.lateSet); every play's broadcast time (ESPN wallclock) and the synced clock
- Rejected: an "at risk" eligibility set (the user); a new decidedBy for the Veto meeting (a refinement of a pick says it); remodelling a pairs cast's members (the member is recorded, the team scores)
- Then (the user, 2026-11-28: "yes, build only the moment it names"): a pick that puts people on the line builds one moment, Picked at <segment>, in the pick's own words, -0.5 by default and tagged danger; no Picked first, Not picked or Put at risk beside it. No built-in has such a pick; the library's two drafts (Big Brother, The Amazing Race) were recompiled; compare-totals against origin/master moved no league (production's 2026-11-21 backup, 10 leagues; the local database, 6)
- Rests on: src/lib/game/formats/rulebook-{schema,moments,compile,research,describe,entry}.js; src/lib/sports/clock.ts; tests/rulebook-score-it.test.js, tests/sports-live.test.js

## 2026-11-28 · Community scoring starts now, Survivor 51 included (B4)
- Decided by: the user ("i dont think survivor 51 completion is blocking that since the results are drafts until the researched results come in")
- Why: community results are only ever a draft; research's results replace them and stay the final say, so running beside a real game moves no final score
- Rejected: waiting for Survivor 51's finale (B4's recommendation)
- Rests on: docs/PLAN-community-scoring.md (the plan, for approval)

## 2026-11-28 · Community scoring: the couch's draft for now; a draft result research contradicts never reaches a later viewer
- Decided by: the user, answering PLAN-community-scoring.md's two questions
- Why: "for now itll default the couch" (later everyone watching the show, with calculated-trusted, untrusted and maybe incentivised scorers); "it matters only if its proven incorrect on final results. I dont want false draft scoring to appear for people watching on their own pace if we know its incorrect": once research's results are in, a contradicted draft result stops counting and never reaches anyone who hasn't seen it; an agreeing one reaches later viewers as research's, at the couch's moment
- Rejected: a show-wide draft now; "you tapped" kept visible after research (B2's recommendation, reworded by the user's rule)
- Rests on: docs/PLAN-community-scoring.md

## 2026-11-28 · Community scoring, slice 1: what reaches you is worked out from what has reached you; the poll asks; the server takes the cast
- Decided by: the agent (default: the user hasn't been asked), building PLAN-community-scoring.md's slice 1 on the user's answers
- Why: splits and the answer that counts are among the results that have reached you, so an answer still ahead of your clock never tells you early that someone disagrees; each tap reaches you on your clock (yours and your together session's at once, as its reactions are; the rest 30 s after), someone else's result once its latest tap has (B1), yours from your own tap, and one you've opened stays when someone agrees later
- Why: watch along's poll gets results only when it asks (`rv`) and null while their version holds, a row of a few dozen bytes each 5 s; the full list each poll would have been ~20 KB, ~16 MB an hour a viewer from Neon, and would have shipped with nothing reading it
- Why: agreeing is judged over every tap on the couch's results, whoever shares, so the same answer is one result; the server takes any name in the season's cast, as many as the entry takes, and who's offered (still in, named by tonight's results) is Score it's picker's from entryShapes, since some shows bring people back
- Why: the three tables are backed up with the couch's games: a draft is replaced by research's, but whose drafts research agreed with is what a scorer's trust would be earned from later (the user's trusted scorers)
- Rejected: the full list each poll; refusing someone already out (a returnee would be refused); agreeing only with what the adder can see (two identical answers would show as a split to anyone who sees both)
- Rests on: src/lib/game/live-results.ts (reaching, tapDelay); src/lib/server/live-results.ts (liveResultsVersion); tests/live-results.test.js; scripts/dev-test/check-community-scoring.js

## 2026-11-28 · Community scoring, slice 2: votes read as each person's count; a group's win by its name; research's results nobody scored, one a moment
- Decided by: the agent (default: the user hasn't been asked), building PLAN-community-scoring.md's slice 2
- Why: "a tap per vote, then who's out" (Round 2f) is stored as each person's count so far, a result each count: two people counting the same votes agree, a different count is a split (the most recent confirmed counts), and each tap is your count going up (replaces); who went home stays its own result. The draft gives "got votes and stayed" to everyone with votes who didn't go home; zero votes and voting with the majority stay research's (who was at the vote and who cast each vote aren't in a reading)
- Why: a group's win is the group named (two taps on Toka agree whatever its members were taken to be), its people are its members at the episode (the season's first groups and research's changes, `groupsAt`), and it's judged by research's groups (a swap tonight included)
- Why: research's results nobody scored reach a later viewer one a moment or way out, with everyone research gave it to, at the end of its segment's time (the couch's latest there, 30 s on) or the episode's end, covered by an id that names nothing; the screens decide how they show (BACKLOG 278)
- Why: a face-off whose loser goes home (fire-making, The Challenge's elimination) gets its way out in entryShapes, so who went home from it can be scored; an amount is a whole number; a talk show's +1 may name one person
- Rejected: each vote as its own numbered result (a missed vote would put every later one out of step and split them all); expanding a group to its members only (two taps would split when the members known changed); dropping research's unscored results (a later viewer would watch a night with gaps)
- Rests on: src/lib/game/live-results.ts (liveRecord, verdictOf, researchItems); src/lib/server/live-results.ts (groupsAt); migration 0458; tests/live-results.test.js; scripts/dev-test/check-community-scoring.js

## 2026-11-28 · The live view is built in slices; until Rounds 2n and 2k are reviewed, today's reactions and start and end stay
- Decided by: the agent (default), building BACKLOG 278 on the user's "make sure we are picking our chosen designs"
- Why: the chosen live view (Rounds 2b and 2g) replaces the whole watch along screen, so Score it and the results are built in it, not grafted onto today's; 3a is the frame, the feed, Score it (2f) and approach B (2l, the user's pick, without swipes); 3b the game cards on served draft standings. Rounds 2n (the reactions line) and 2k (the ways in, the end) are awaiting the user's review, so the reactions button opens today's reactions as a sheet and the start and end panels are today's. Today's controls keep their places in the design: the clock chip opens Set the time with ±10 s, the mode and End; for a live viewer the top button is the ad break
- Rejected: Score it added to today's screen (a hybrid of no chosen design); building 2n's line or 2k's start sheet before the user's review
- Rests on: src/new/show/live-view.tsx, src/new/show/watch-along.tsx; story https://claude.ai/artifact/Cfo6mxsaJvtpo1xQX1Qm36

## 2026-11-28 · Rounds 2n and 2k built into the live view
- Decided by: the user ("continue here with 2n and 2k"), building the agent's two rounds that were awaiting review; the details below are the agent's
- Why: 2n: the line above the thumb carries the couch's latest reaction at its moment and how many you haven't seen; after your result lands, the toast with Undo (3.5 s), then the line is one-tap reactions to it (10 s); the room is a sheet with tonight's results as dividers. 2k: the start sheet lists what locks when you start (your lineups and picks, from a small read), Start (the airing if it's on now, where you left off, or the top), Join someone ahead of you, Set where you are; before airtime Start opens the live view counting down; the end is your night, each game's line from the draft
- Kept: the app's four quick reactions (fire, laugh, eye, crown) where the mock drew five emoji (the reaction kinds are the server's); the end's Reveal only once research's results are in (else Back to Tonight)
- Rests on: src/new/show/watch-along.tsx (RoomSheet, StartPanel, EndPanel), src/lib/server/live-games.ts (liveLocks); story https://claude.ai/artifact/Cfo6mxsaJvtpo1xQX1Qm36

## 2026-11-28 · Tonight's Start card replaces the progress control and the night strip on a night with an episode for you
- Decided by: the user ("continue here with the tonight card"), building Round 2k's Tonight; the details below are the agent's
- Why: Round 2k's n-tonight, n-early-tonight, o-behind1 and o-behind3 lead Tonight with the episode and one yellow button, who's on it, then your games with a lock only where picks lock. It shows an hour before airtime, on air, one behind and several behind; any other time (caught up with nothing on, own pace, a sport) Tonight keeps its progress control. The behind question's line gives way to it: Watched some already? opens the same guard on its picker, Already watched it? the guard itself, so one at a time and Up to… stay. A waiver claim keeps its own time ("Claim by Sun 4:53 PM"), never "before you start". Starting the live view locks your moves (Lock in's server lock) since the start sheet says they lock
- Rejected: the card beside the progress control (two ways in, two yellows); keeping the night plate under the card (each game's moves said twice); "Show results" for a show you only watch (it has recaps, not results)
- Rests on: .impeccable/mocks/casual-r2g/ways.part.js tonight2; story https://claude.ai/artifact/BkBiGRGe87iuZbvigpWpB2

## 2026-11-28 · Tonight's Start card sits between the header and Before you watch (version 2)
- Decided by: the user ("you replaced too much... the timeline. Stats"), then their three picks: the timeline stays in the header with the card under it; Before you watch with places is the one games list; who's watching now shows on the timeline
- Why: the first build read Round 2k's first view as the whole top of Tonight and dropped what it didn't draw (the timeline, Lock in, each game's Pick, Claim, Edit). Now the header keeps your mark and the timeline (watchers halfway into the episode they're on, ringed live, not before airtime), the card holds the episode and its button in Watch along's place, and the strip's plate stays under it for the card's episode, each game's place or streak on its name line and a row for a game with nothing to set (its team still in, your card). One yellow: the plate's while something's due, else the card's button. Each fact once: "N behind" and "on air now" stay the header's. Lock in shows once the episode's aired (the server's lock needs it)
- Rejected: the card's own watchers line and Your games tonight list (the first build); the card inside the header; the timeline lower down the page
- Rests on: story https://claude.ai/artifact/BkBiGRGe87iuZbvigpWpB2 version 2; supersedes this day's "Tonight's Start card replaces the progress control and the night strip"

## 2026-11-28 · Someone who watches sees the couch's games after the episode they've seen
- Decided by: the user ("Yes", on mock E's first call)
- Why: following the couch's games is part of watching with them, and a watcher had no view of them on Tonight. In E's darker chapter (You last watched · Episode N), under the episode's Out plate: "The couch's games", a row per game with its leader or who's still in, results only up to the watcher's own mark; a game they can still join says "join from Ep N"
- Rejected: Tonight showing a non-player only the games they could join (today)
- Rests on: story https://claude.ai/artifact/6D5FYyWtzGSjTFyfHhf9H5 version 2; docs/design-round/tonight-split-spec.md

## 2026-11-28 · Tonight is E, marked chapters: the next episode on top every night
- Decided by: the user ("Agree, continue"), on the recommendation to keep one order
- Why: the page is read at a glance, and an order that flips by situation makes you work out the night first. Tonight has three parts, each headed by the timeline's own mark: the episode up next (outlined, ringed red while on air; "Tonight" only when it airs tonight, else "Up next") with everything you can do; You last watched · Episode N (filled, a darker chapter whose heading pins) with the Out plate, your games' results or the couch's games, stat of the week, GIF, Discuss and recap; the season so far (the timeline's solid run) heading Stats, then Play it for someone with no game. Caught up, the next episode is a short card (its day and time, Watch along) and the last episode sits right under it. Motion per docs/design-round/tonight-e-motion-pfd.md: the next episode's mark travels from the timeline into the card; one loop (the live ring); tap a timeline mark to go to its chapter
- Rejected: A, B (black and white: the user disliked it), C and D on their own; today's caught-up order (Last time above Next)
- Rests on: story https://claude.ai/artifact/6D5FYyWtzGSjTFyfHhf9H5 version 2; docs/design-round/tonight-split-spec.md, tonight-e-evaluation.md, tonight-e-motion-pfd.md

## 2026-11-29 · Tonight's card mark no longer flies in from the timeline
- Decided by: the user ("One thing I don't like is the animation that drags the episode number from the timeline to the start watching area")
- Why: the user disliked it on seeing the built story. The card's mark is simply there with the card; its words still rise in beside it. The rest of E's motion stays: the timeline's run draws and its marks settle on arrival, the live ring breathes, the pinned heading's mark settles, the chapter's rows rise in once, Stats' run fills
- Rejected: keeping the flight; replacing it with another arrival beat for the mark (not asked for)
- Rests on: story https://claude.ai/artifact/Kd4P732XoYziMutstATaSC

## 2026-11-29 · Casual first Round 2's questions answered (BACKLOG 276)
- Decided by: the user ("To #3 yes to all except big brother")
- Why: hiding a friend's result also takes it out of your own draft points; catching up, a live game (Weekly Lineup) plays on without you and you see its results as you reach them; the first game you play leads the game cards; tribe tiles take a colour edge, not a full fill. Round 1's, as their specs drew them: making a game asks one question at a time (casual-r1b-spec.md); a row in the stats table picks; a tap on a game card's pill starts the couch's one-game Pick'em (casual-r1-spec.md open question 1); four tabs, This week · Schedule · Games · Chat (open question 3)
- Rejected: designing Big Brother from the show before its rulebook (the user's no): its rulebook's review on the desk comes first (BACKLOG 275's fixes)
- Rests on: BACKLOG 276; stories in casual-r1-spec.md, casual-r1b-spec.md and the Round 2 stories

## 2026-11-29 · Suggested is worked out on the page; only its dismissals are kept
- Decided by: the agent, building PLAN-sport-show.md slice 5 (the user: "Continue")
- Why: everything a suggestion needs is already on This week (the couch's teams and who follows them, the week's games, the calls, your season calls), so working them out there needs no new reads; the spec's rule that a dismissed one never nags needs the server, so dismissals are a table (0459) read and written through /api/sports/suggested
- Rejected: backend 3.6's GET /api/sports/suggested returning the suggestions (a second read of the same data, and the week from the provider again); dismissals in browser storage (they'd come back on another device)
- Rests on: docs/design-round/casual-r1-spec.md "Suggested"; docs/PLAN-casual-backend.md 3.6

## 2026-11-30 · A final you haven't seen is held on the sports pages too (reverses B1's decision 2)
- Decided by: the user (BACKLOG 306, "1, yes")
- Why: someone coming to a game they recorded passed its final on This week and the game's sheet before reaching Watch along. Now a
  final shows its score on This week, the Schedule and the game's sheet as it does on the hub: once you've seen it (shown it, or
  watched it live), else held, with one sheet for the card's tap and its eye.
- Rejected: finals open on a sports page (B1's decision 2); holding only behind Watch along.
- Rests on: docs/design-round/watch-along-late-journey.md, rounds 2 and 3.

## 2026-11-30 · The recap's Reddit: one comment from each team's subreddit per part of the game
- Decided by: the user (BACKLOG 306, answer 2: "since scoring could be high in games")
- Why: a part of the game's most voted comment from each side's thread. Football and basketball: per quarter; hockey: per period;
  overtime counts as a part. Baseball: after each inning with a run; through scoreless innings (a pitchers' duel), every 2 innings.
- Rejected: the two most voted a quarter plus the top one after each score (too many in a high-scoring game).

## 2026-11-30 · Watch along on a game that's on opens on Watch from the first time in
- Decided by: the user (answer 3, agreeing with the recommendation)
- Why: one tap more for someone watching live (Go live, under the picker), none for someone behind; the answer is remembered for
  that game, so the next time in opens where you are.

## 2026-11-30 · Welcome back asks after 15 minutes away
- Decided by: the user (answer 4: "15 minutes")
- Why: back in the live view 15 minutes or more after leaving it with the clock running (live, or your own clock running), it
  covers the game and asks Back where you left off or Carry on. A paused clock never asks.
- Rejected: 10 minutes (round 2's proposal); 20 (the user's first suggestion).

## 2026-11-30 · A sports game's place: the league is the home, the game is the place
- Decided by: the user ("ill take all your recs"), on docs/design-round/season-page-proposal.md (story claude.ai artifact
  PRt9QL4hNvDBLqkQ4pLiaP).
- What: all four. Every door to a sports game lands on the game (the hub's score: the game's sheet; All games, the league's Games tab,
  the bell, joining: the game's page; its Back with nothing behind: the league's Games tab). A game's page is kicked by what it's
  about ("Cardinals at 49ers · NFL Week 12", "49ers · NFL 2026 season") with the league's short name. A one-game page is about the
  game (its card and Watch along, the couch's picks side by side, how it went for you, How it plays). A team season's own pages land on
  the league's. The game's GIF moves to the game's sheet.
- Why: a fan of neither side saw "49ers, 2026 season" (the engine files a game under its home team's season); nobody's apps file a
  game under a team.

## 2026-11-30 · A game's title: the name someone gave it, else its question
- Decided by: the user ("yes"), on Claude's answer to "does the title PICK'EM confuse the user?".
- What: a name the maker or whoever runs it gave is the title; else the game's question from its sentence ("Who wins?"), with whose
  and what kind as a small label ("Alex's Pick'em"); a season-long game keeps its name ("Every 49ers game"). The long built names
  ("Over/under · 2nd half · Cardinals at 49ers, Week 12") leave the title (BACKLOG 305).
- In a list (built 2026-11-30, BACKLOG 305, the same rule): the kind (or the name given it), then what it's on: one game's teams
  ("Pick'em · Cowboys at Eagles"; its week where the row has room for a second line), a team's season "Every Eagles game", a run
  "3 Eagles games". Never the team season it's filed under. The feed and the push say it alike ("Riley started Squares").

## 2026-11-30 · Picking by the numbers: the stats plans combined (PLAN-player-stats.md)
- Decided by: the user ("ill take all your recs. except with #4 i dont remember saying anything on topic, so pick whatever youd
  reccommend in general"), on the story https://claude.ai/artifact/3k7iGsi55RbXRBcb81kkyP.
- What: one stats table for sports and shows, at every pick (Pick · Stats), in the league's new **Players** tab and the show's Cast tab
  (**Faces** first, then Stats, remembering the last used). A show's face plates pick on a tap; in a list or table a ring on the row
  picks and the name opens the person (Claude's general recommendation: a tap to learn never picks). It supersedes casual-r1b's
  switch, casual-backend's stats reads, casual-r1c's rules and casual-first's Part C.
- And (the user, the same message): "keep in mind all the different types of games a show can have. The complete fluidity of a show
  (defined by its rulebook) and the game itself. all being a fluid data structure." Which moves get the switch, which number leads,
  the chips, the words and the faces all come from the rulebook's blocks and the game's spec (the plan's "Fluid by design").

## 2026-11-30 · Picking by the numbers, the first build's three calls (PLAN-player-stats.md, "Built so far")
- Decided by: the user ("I'm fine with your recommendations for your questions"), on the story https://claude.ai/artifact/WwoRwwNHZsdfQZmT3vYyJc.
- The league's Players tab is the season only: no "Last 4 weeks" (it would mean keeping every final of a followed league).
  **Replaced the same evening (the user: "for sports we should be able to search/filter by team and timespan. And if we tap a team,
  say patriots, the players tab will start with the team filtered")**: two menus under the search, Team and which games (This season,
  Last week, Last 4 weeks; a daily sport's Last 7, 15, 30 days), a stretch counted from the league's kept finals (read once each, for
  everyone, HOSTING.md); the team rides between Schedule (a team's schedule) and Players in the link; finding a player finds a team's.
  The name column went to 42% so a long surname keeps a line (13 px from ten letters).
  **Then any span (the user: "adjustable time frames rather than just whole season and 4 weeks")**: the which-games button opens a
  panel in place, the presets as chips over a two-thumb range of the weeks that are over (a daily sport's days), the span in large
  type, applied once the thumb stops. A range over a picker of From and To: one control, preset to the season, both ends in reach of
  the thumb.
- Research writes each hand-added moment's short name (`customMoments[].short`, the rulebook research prompt); the desk can
  still set `momentNotes[id].short`. Survivor's own vote question already asks every attendee's count, so plan 1.7 needed no change.
- "Who goes home?" leads most-in-danger first; a survival pick (who stays), fewest first.

## 2026-12-01 · Show games: the game page is a fantasy league page, yours first (BACKLOG 318)
- Decided by: the user. On the landing page: "I feel like we are starting to stray from a comfortable typical fantasy style app
  navigation. We want the navigation to be natural and familiar and informative." On its first draft: "Shouldn't edits to their
  upcoming week (or view of their current picks/lineup) be upfront?" Then "Looking better!", and the build is next.
- What: a header with your line, Rules, the gear and ⋯; pill tabs named by job and generated per kind, your own first (My team, My
  pick, My answers, My card), then everyone's results, Standings (with the season grid), Castaways; a yellow dot on your tab when
  something's due; an alert only when you're behind. [game-page-league.md](game-page-league.md); build from
  [show-games-build.md](show-games-build.md).
- Rejected: the landing page's moment slot and view pills, the four-tab combo, the league page with Scores first (all kept in the
  mock, stamped superseded).
- Rests on: Sleeper, ESPN, Yahoo, FPL and Splash's league pages (familiar beats clever for navigation).

## 2026-12-01 · Show games: you and them from any tap, moves as sheets, watchers, the nudge (BACKLOG 319, 321, 322)
- Decided by: the user ("1 Yes. 2 backlog." and "3b, the sheet, like your rec. 3c, everything, nothing past their watched episode,
  and the ability to join from where they are at if possible. 3d, your rec.").
- What: tapping anyone opens you and them side by side; every move is a sheet over wherever you are; a watcher sees everything players
  see, nothing past their mark, and joins from where they are where the game allows it; a one-tap Nudge for a friend who keeps
  missing, once an episode, seen only by them. The night's awards in the couch's chat went to the backlog (322).

## 2026-12-01 · Show games: the live season's timing isn't a deadline
- Decided by: the user ("I don't care about the current survivor season, that's not a road block as long as we don't ruin the data").
- What: the redesign is built when it's ready, not before the finale; the three real leagues' data must never be damaged, so every
  slice is rehearsed on a production copy with a totals comparison before a push.

## 2026-12-01 · Buying advantages: yes, then paused as an idea (BACKLOG 323)
- Decided by: the user ("yes buying advantages", then "lets actually pause this feature and add it to the backlog of ideas").
- What: out of the coverage round; its proposed shape (FPL's chips in the show's words, bought from a purse, played before the lock,
  revealed at it) is kept in [game-page-coverage.md](game-page-coverage.md) for whenever it's picked up.

## 2026-12-01 · Show games: the details the build draws (Claude's defaults, after the user's picks)
- Decided by: Claude (default), filling in what the chosen page left open; each is drawn in the mock's chosen frames.
- What:
  - A pick or an answer chosen on the tab lights "Pick Linnea" or "Answer Devin"; "Lock in" stays the strip's word for closing all
    your moves.
  - A lineup changes in its sheet: Swap and Start open the lineup sheet (game-glance's design, keeping today's captain, group
    slots and Lineup · Stats). Its button is Save, as today's: saving never locks.
  - Being behind, the alert's button is today's reveal, with today's words ("I've watched Ep 7 · Reveal" at your own pace).
  - A watcher's first tab is named Join (a state renames a tab, never adds one); they see no gear.
  - Bingo's first tab is My card; Outlast's is My team, with nothing to set each episode.
  - Standings carries today's season grid under the ladder; the gear and ⋯ stay in the header, as today.
- Why: nothing today's page has is lost (show-games-build.md's table), and the words stay the app's own. States not designed yet
  keep today's components until the user picks Lane B's designs.

## 2026-12-01 · Show games: informative picks and the castaway sheet on the new page (BACKLOG 318)
- Decided by: the user ("i think theres one thing we are missing. 'Informative Picks', in other words the ability to see/sort/filter
  the cast stats (to whatever I want) while making a pick, lineup selections, etc." and "tapping on a cast members icon ... should
  bring up their bio and a stats page, which would not only show their stats but if they are 'holding' any advantages").
- What: both are today's, live (picking by the numbers, PLAN-player-stats.md, 2026-11-30; holdings, PLAN-cast-properties.md 6b), and
  the redesign had dropped them from its new move paths. Drawn on the chosen page: Pick · Stats on My pick and My answers, Lineup ·
  Stats in the lineup sheet, the Castaways tab as the stats table (any of the show's stats as chips, Still in · Everyone, who has each
  one by name), and every castaway's face opening today's castaway sheet (the bio as billed, what they hold in plain words, each
  episode, their numbers; from a move, Pick or Start at its foot). Every move path keeps all of today's Your moves sheet.
- Faces carry no mark for holding something (2026-11-16's rule: only a mark that reads neutral, none designed yet).
- The Traitors' Dagger and Seer aren't tracked as holdings (its rulebook declares only Shields): BACKLOG 324.
- Story: https://claude.ai/artifact/LZD7bya2n3yhPoNaLYX6YY. Open with the user: whether it's drawn right, and a time span for a
  show's stats like sports' any span (recommended: yes, in slice 1; the server already counts any episode range).

## 2026-12-01 · The stats table: player nameplates, a time span, and its own design round
- Decided by: the user ("I like the direction; the ability to switch between pick and stats. I want player nameplates next to
  cast rather than player names typed out (scales better). Also we can consider a redesign for the stats tables; I certainly want
  a timespan filter available too. Go thru the methodology for that particular subsection").
- What: Pick · Stats stays. Who has each castaway shows as player nameplates, and a show's stats get a span. The table went through
  the method ([stats-table.md](stats-table.md)), and its design is proposed, waiting on the user's look (story
  https://claude.ai/artifact/FCVYBN59TgmG8r7jo7dD6v).
- Claude's defaults inside it, open to the user's no:
  - **The nameplate:** a lower third in miniature; yours is YOU in the You badge's bone (the One Chyron Rule).
  - **The bar measures the number beside it,** never inverted for "fewest first".
  - **At a pick,** the pickable come first at a tie and the rest say why.
  - **The span button reads its value** and resets in a tap.
- Sports: improving theirs with this is the user's "tbd", not this round.

## 2026-12-01 · The stats table chosen, the nameplate as drawn, the season's turning points as span presets
- Decided by: the user ("ill take all your reccommendations"), on the story https://claude.ai/artifact/FCVYBN59TgmG8r7jo7dD6v.
- What: the table is chosen ([stats-table.md](stats-table.md)). The nameplate stays as drawn: a lower third in miniature, yours YOU
  in bone. A season's turning points ("Since the merge", "Since the swap") join the span's presets when it has them. It's built in
  the show games build's slice 1. Sports stay the user's later call.

## 2026-12-01 · Show games, the season's lifecycle chosen (Lane B round 1), and co-op with someone behind
- Decided by: the user ("Go with your recommendations on all four, and pick the frames"), on the story
  https://claude.ai/artifact/R5YYkBHS8FjGKqkkNmrNDt.
- What: the league page across a season is chosen ([game-page-lifecycle.md](game-page-lifecycle.md)): the draft as the first tab (Draft
  and Board for a snake; Draft for a blind draft), a waiver window's block, claim sheet and run, the finale, and Final with the
  header's result line. The `state-*` frames moved to the mock's `window.CHOSEN`; the build makes them slice 4 of
  [show-games-build.md](show-games-build.md). Lane A needs the mock copied again.
- **Standings sits out a draft** until Ep 1 counts: three tabs, or two for a blind draft, then four.
- **The finale picks lead My team while they're due,** above the lineup.
- **Co-op with someone behind:** their answer counts once they catch up, so a life the couch lost can come back, shown as "Ep 7 cost a
  life · Sam hasn't watched yet, and Sam's answer could still save it". Chosen over the engine's rule today (only answers from people
  caught up when the episode settles count), which makes a behind player's answer count for nothing. BACKLOG 325.

## 2026-12-01 · Show games: stages, bots, one-episode games and the dials chosen (Lane B round 2)
- Decided by: the user ("1, for Bots im fine with the names as long as we give them a robot nameplate profile picture. 2 not sure i
  fully understand but ill take your rec. 3 yes"), on the story https://claude.ai/artifact/Cr8tS34kn4E7TM7syUXz5h.
- What: round 2 is chosen ([game-page-dials.md](game-page-dials.md)) and becomes slice 5 of [show-games-build.md](show-games-build.md).
  A game's shape changes the header and the tabs; a dial is a mark where it acts, a block only while it asks for something.
- **Computer players keep their names (Ada, Max, Ivy) with a robot as their face,** in their own colour, wherever a face or a nameplate
  shows. "The bot" stays Beat the Bot's opponent, with its own tile.
- **A game in stages keeps the stage's own place** ("6th so far") on the rail beside the overall (Claude's recommendation, taken).
- Lane A needs the mock copied again.

## 2026-12-01 · Show games: the last dials and round 2's later moments chosen (Lane B round 3)
- Decided by: the user ("1 yes. 2 id go with the latter so a player always definitively knows. 3 yes fix all"), on the story
  https://claude.ai/artifact/24NwGDh4oDsKL8fs2j1qSm.
- What: round 3 is chosen ([game-page-dials.md](game-page-dials.md) sections 6 and 7) and becomes slice 6 of
  [show-games-build.md](show-games-build.md): a pair slot, bounties, a secret role, a parlay, three legs; a twist sealed until its
  episode starts, the chooser's Change, a twist looking back, beating the bot, a lost stake.
- **A secret role is said plainly to everyone, never who:** its holder sees "You're the Traitor", everyone else "You're not the
  Traitor" (1 of the 6 of you is). Chosen over showing non-holders nothing (Claude's recommendation), "so a player always definitively
  knows".
- **The check's fixes to chosen frames, all taken:** a real minus and quarter points exact everywhere; a ladder with a total below zero
  diverges from a zero mark; Beat the Bot's Won tag solid; the stakes head on one line and "staked" only where someone staked; a pick's
  caption a count in words; a lineup row's last episode "+2 Ep 8".
- Lane A needs the mock copied again (the whole folder).

## 2026-12-02 · Outlast's live card is everyone's team at once; after the merge nobody has a group
- Decided by: the user ("doesn't show the info a typical user would want nor expect. there's no real comparison needed"; on the
  story https://claude.ai/artifact/8pTgMbkmwczS3sZUgbATFa: "like it, implement")
- What: each row a person's castaways as named faces in drafted order with the season total; out greyed in place with "Ep N";
  tonight's moments under the face (a tribe's win on each member's face, kept as built); a boot drains grey with a red "Out tonight".
  No compare, no fold. The cast card's Who's out lists the most recent first. From a phase that ends the groups (the merge) the
  calls, Score it and the cast card read nobody as grouped, whatever research recorded.
- Rejected: Outlast on the Weekly Lineup's card (Round 2j; every face the same number); faces-only rows (names unreadable, 2026-11-28).
- Open: the game's finale calls (final three, winner) on the card, or the game page only; tribe-win tags only on your own castaways.
- Rests on: docs/design-round/outlast-live-card-journey.md; `story-live-view.js --outlast`; commits f9ceae82, fa635e8e, dedcaf46.

## 2026-12-04 · Make a game's polish and the player picker ship with their recommended picks
- Decided by: the user ("ship them with your picks"), with the watch along split's merge ("when we are all done with the plan i
  want to commit merge and push to prod").
- What: BACKLOG 346 to 349's Make a game polish (story https://claude.ai/artifact/EsGneue1b657dhmtTqWZxE) and 350's player picker in
  every sports player list (story https://claude.ai/artifact/PTQGAnPf8Bgkh2VmbTuHLq) ship as built, with the recommendations their
  stories made; their open choices are closed that way.
- Rests on: docs/design-round/make-a-game-r20-*.md, docs/design-round/player-picker-350-*.md; docs/PLAN-watch-along-split.md.

## 2026-12-05 · More calls on a show (BACKLOG 335 steps 1 to 4) approved with the main session's picks
- Decided by: the user ("approve with your picks"), on the story https://claude.ai/artifact/SKDVRLBq4odxf5HDhQJsJJ after the review
  pass (613aad41).
- What: (1) the three pieces with no sports twin ship as built: the head to head's square and its "The two" picker, Your own's
  "Answered with", the card's count line. (2) Research's new plain-words asks (db/show-call-research.js) are approved. (3) The vote's
  over/under stays dropped where the cast doesn't vote (the Traitors' murder, a viewers' vote). (4) Every Anyone question offered
  before 335 comes back and stays (Survivor's three idol ones, the Amazing Race's two, and the three others the review's rules had
  cut: the Traitors' "Turned down the offer", a housewife's and a new hire's "Arrived partway through"): they read fine as questions
  and sit under All calls, so they don't crowd the first view. The review's rules 3 (words that read alone, 36 letters) and 6 (never
  a patchy moment) hold for the new kinds only; a test pins every Anyone master offered before 335.
- Rests on: docs/PLAN-show-calls.md "More calls"; tests/show-calls.test.js; commit after 613aad41 on `calls`.

## 2026-12-06 · A sports league's record counts each pick, and lives on a Your picks page pushed over the Games tab
- Decided by: the main session (default, while the user hasn't answered), on the user's "how often am I right in my guesses and the
  performance of my teams" (production's Week 13 Games tab, 2026-12-06).
- Why: "how often am I right" is a rate over answers, not games: a week's Pick'em of 14 games is 14 picks. A draft and Squares have
  no right or wrong pick, so they count only by place, with the couch. The shows' Finished games page is opened from the Games tab's
  foot; the sports twin sits in the same place, so nobody learns a second way.
- Rejected: a sixth league tab (the fantasy apps' navigation stays: dont-reinvent-the-wheel); a record on the hub (the couch is
  shielded from sports); a record by games won (solo games would all be "won").
- Rests on: docs/design-round/sports-results-spec.md; season-games.ts seasonArchive and whats-on.tsx ArchivePage (Round 3).

## 2026-12-06 · "Your teams" on the record means the teams you pick, your followed teams marked
- Decided by: the main session (default; asked of the user in the story).
- Why: a pick record by team ("picking the Eagles: 5 of 8 right") answers whether backing your own team costs you, which is new
  data; a followed team's win–loss record is already on Standings.
- Rejected: the followed teams' own records (said once already, on Standings).
- Rests on: docs/design-round/sports-results-spec.md, Open questions.

## 2026-12-08 · Round e2r: a game before its first result shows its rule as pictures, who's in, and never a place
- Decided by: the main session (the user's "fixes and then the 5 which need designs"), pending the user's review of the story
- Why: E2's review found 26 of 43 kinds leading with "1st of 1" before anything happened and the rule as capitals (docs/design-round/e2r-spec.md, e2r-first-view.md R1 to R5)
- Rejected: keeping the chips beside the pictures (two statements of one rule); a place of one when solo (no comparison exists)
- Rests on: .ui-atlas/review/e2e-create/review.md; docs/design-round/e2r-check.md

## 2026-12-08 · A kind of game the couch is too small for shows, dashed with its need, and offers computer players where they play it
- Decided by: the main session, pending the user's review
- Why: 19 kinds vanished for one person with no word; R5 (every held state says its reason and its way in)
- Rejected: keeping them hidden (they read as missing); offering them on the menu's squares (a square is a ready game)
- Rests on: docs/design-round/e2r-spec.md, Page 2

## 2026-12-11 · Outlast's refill at the merge is offered in Start a game, never the default
- Decided by: the user ("Offered, not default"), asked in round e3o
- Why: the couch's Survivor 51 Outlast refills everyone who's out at the merge with one optional swap, so a low player count's game isn't a lost cause halfway through; the default stays the team that only loses people
- Rejected: on by default on a show with a merge; leaving it to Manage this game only
- Rests on: restore_finale's Survivor 51 Outlast (waivers from the merged phase, one swap, no free agency, no fallback); docs/design-round/e3o-spec.md

## 2026-12-11 · Round e3o: Outlast in its own terms (the finale call, the race's end, the merge's refill)
- Decided by: the main session (the user's playthrough design round); approved by the user ("approve design", 2026-12-11)
- Why: E3's Outlast pass and three reviewers (118 screens, 22 broken): the own-pace call locked by a clock it didn't keep, the Sole Survivor greyed as gone home in the race, unreachable chases, the call's outcome never told
- Rejected: designing the race as lanes or a "what's still possible" strip in this round (a larger display, after the words hold)
- Rests on: .ui-atlas/review/e3o/review.md; docs/design-round/e3o-spec.md, e3o-first-view.md

## 2026-12-19 · The matchup screen (the general redesign's piece 1): one page for every sports game you tap, the Call it folded in
- Decided by: the round's skills (Intent's spec, PFD's first view, Impeccable's shape and the check), inside the user's ask of
  2026-12-18; built and waiting on the user's review (the story: https://claude.ai/artifact/Y41KSmiEgVoBLAf6EWVVry)
- What: a page under the league (`/league/<league>/game/<event>`), every door lands on it, Back with nothing behind to the league's
  Games tab; the one-game who-wins game page (the Call it page) redirects to it (assumed: the user's open question). Before kickoff the
  two teams are the pick, both on a quiet plate; one pick writes to every couch game you're in on the game that asks who wins, and in
  none it starts or joins the couch's Call it, said before the tap; a Pick'em tap never joins the public Call it unasked (its row's
  "Join with the Giants" carries your pick). The couch's faces carry first names; the couch's split as a bar is dropped after kickoff
  (held, its numbers read as a score; the user's question). Held, live and final are one state ("Started" and its time, Watch along
  the one yellow) and Show the score asks first in place ("Show the score? Just for you"); records and form are held before kickoff in
  the head as in Going in. The two-sided bar has solid halves (no hatching: the user dislikes dashes), a close away colour lifted.
- Why: the map's verdicts (the sheet and the Call it page showed one game twice); ESPN, theScore and Yahoo's game pages at 390
  (matchup-research.md); the check's findings (matchup-pfd-eval.md, matchup-critique.md) and the cold read.
- Rejected: a full sheet (no address, sheets stack under the drill levels); two pick rows for the Call it and the Pick'em (the map's
  "WHO WINS?" twice); odds, the total, tickets or news on the page (betting's frame).
- Open for the user: the look (Lower Third assumed), folding the Call it page, the couch's picks before the lock (kept at the lock),
  names under faces, the couch's bar after kickoff, Show the score asking first on sports.
- **Settled by the user's review (2026-12-19):** the look is reopened (its own round, session 4 of the redesign lane); folding the Call
  it page stands; the couch's picks show as they're made, before kickoff, in every sports pick game (the next entry); names under faces,
  the couch's bar dropped after kickoff and Show the score asking first stand (reviewed, nothing raised).
- Rests on: docs/design-round/matchup-spec.md, -first-view.md, -shape.md, -pfd-eval.md, -critique.md; redesign-map.md, "Piece 1".

## 2026-12-19 · The matchup screen, round 2: picks shown as they're made, a take-back you can see, More picks
- Decided by: the user's review of piece 1 ("Don't hide picks until kickoff, one tap is fine if the undo or deselect is intuitive. The
  look however, if you think it can be improved I'm very open. For one; I think more ways to predict/pick/play should be available on the
  screen..even if some is hidden under a collapsible section."), then the round's skills (Intent's spec delta, PFD's first view,
  Impeccable's shape, the check, the cold read)
- What: every sports pick game shows its picks as they're made, through the spec's own `shown: 'picked'` (opened from a side to any
  short-list answer: a side, people, a group, yes or no, over or under, a choice), on the sports defaults (Pick'em, Pick a few) and
  Make a game's questions; no new setting. A Call it is a Call it by being one game with one winner question and no part, never by its
  shown picks. One tap still writes your side to every couch game you're in on the game; after it, "Your pick" on your side, where it
  went with a tick a game as each save lands, and Take back; no toast after a first pick (Take back is its undo), a toast with Undo
  after a change or a take-back; a tap that started or joined a Call it is undone whole (out of it, and a game it started is gone),
  never asked first. More picks under who's favoured: "More than 44 points in all?" and "Who scores more in the 1st half?", each one quiet
  couch game started by the first answer, its faces shown as made, +1 if right; a fold, More ways to play, holds Start a game on this one.
- Why: the user's words; PFD's R6-R10 (matchup-r2-first-view.md); the take-back the cold read could find without a sentence.
- Rejected: asking before a first pick that starts a game (doubles the move for everyone in none, and the game is quiet: no push, no
  feed row); live calls on this screen (they last a drive and live in the watch along's chat and clock); a per-question due anywhere.
- Kept sealed until the lock: a closest number (shown early, the last to answer edges past someone) and a bracket (copied whole).
- Waits: Most of a stat with the two leaders' faces (BACKLOG 543: a leader named before the game exists); production's existing sports
  games keep their sealed specs until the user says (BACKLOG 544).
- Rests on: docs/design-round/matchup-r2-spec.md, -first-view.md, -shape.md, -pfd-eval.md, -critique.md.

## 2026-12-19 · The look round: three looks built side by side; the user chose Prime Time
- Decided by: the user's review of piece 1 ("The look however, if you think it can be improved I'm very open"), the lane's brief (three
  looks, a real departure among them, on the matchup and one show screen, real renders behind a dev-only switch), then Impeccable's new
  work (seven worlds, the roll e05f273c), PFD's check and the cold read; the pick waits on the user (the story)
- What: A · Prime Time (the broadcast idea rebuilt: team-colour fields on a slanted seam, the score bug, wide italic numerals), B · The
  Big Board (a game-show set: lit tiles, podium name plates, bulbs, a flipping result), C · The Pool Sheet (the couch's pick sheet:
  your marker ring, the highlighter, the strike). Each keeps the screens' layout, controls and rules. The show screen: the Survivor
  Lineup League's page (a game display like the matchup, today's best; Tonight is being rebuilt in another lane). More ways to play
  filled first: most passing, rushing and receiving yards, the 2nd half, then Start a game (BACKLOG 543 built; a team's own total
  waits on an engine step, 545).
- Why: the checks (PFD today 65, A 63, B 55, C 69; the cold read: C easiest, B most fun; the slow filmstrip PASS); one batch of fixes
  (the winner's own mark at the final, one meaning per colour).
- Recommended to the user: C, with A's weight on the pair; B if its fun outweighs that. Mixes were the user's to name.
- **Settled by the user (2026-12-19):** "I like Prime Time best, especially when we incorporate colors, show art, team logos, wherever
  we can. Keep going." Prime Time replaces Lower Third (DESIGN.md and the tokens); The Big Board, The Pool Sheet and the switch come
  out; colour, show art and team logos wherever they can carry a screen; piece by piece without pausing for approval.
- Rests on: docs/design-round/look-round-shape.md, -research.md, -pfd-eval.md, -cold-read.md; redesign-map.md, "Piece 1, the look round".

## 2026-12-19 · Prime Time in: the app's whole Night look, and "lit means yours"
- Decided by: the user's pick ("I like Prime Time best, especially when we incorporate colors, show art, team logos, wherever we can.
  Keep going."), then the lane's build and one check (Impeccable's critique, PFD, a cold read, the slow filmstrip) and one batch.
- What: Prime Time's tokens in globals.css's `.dark`; the matchup, the Lineup League's page, Home's scoreboard rows and the schedule
  cards in it; the switch and the other two looks removed; DESIGN.md rewritten. Lit means yours only (the cold read and PFD: lit read
  as "mine" before the game and "the winner" after); the Your pick tab in every moment, white caps on the dark step (the No White
  Blocks Rule settled the critique's "keep the one white fill" against PFD's "a dark step"); answers of yours one way (the lift and the
  white rule), a team's colour an edge on both; chosen a lift with the white rule.
- Why: PFD 65 to 68 (about 71 after the batch); one meaning per mark, the user's grandma-clear rule; motion-rich over calm when close (the
  pick still lights its field, where PFD offered one brightness always).
- Left: BACKLOG 547-550; Studio its own step; one corner rule.
- Rests on: docs/design-round/prime-time-critique.md, -pfd-eval.md, -cold-read.md, -inventory.md; the story https://claude.ai/artifact/18u6W2x8R1R9Y1EWRoGpry.

## 2026-12-19 · Piece 2: a week of picks as a slate, the new matchup head, a schedule card that never picks

- Who: the user's notes of the morning, relayed by the main session ("half logo, half team color split by a gradient (the colliding
  middle being the team colors). And if someone wins, their team is faded"; "Don't forget game projections and current game stats";
  local shots with "logos, player pictures, etc all loaded"), then the lane's round: Intent, PFD, Impeccable, one check (Impeccable's
  critique 27/40, PFD 67 against the before's about 48, a cold read, the slow filmstrip) and one batch of fixes.
- What: the head (team-half.tsx) on the matchup, the schedule cards and the slate rows; the week's Pick'em as one page (slate.tsx):
  your line, the standings counted from the finals you've seen with what must happen for you to win, a row a game; a team's field
  picks, the bug and the band open; each team's chance from the line before kickoff; held said, with Show scores asked first; the
  schedule card opens and never picks; a live game's stats before its locked picks; How it plays whole and true to shown-as-made.
- Decided here, the user's to overturn: "their team is faded" read as the loser fading (the main session's reading, told to the user),
  yours too, its rule and tab kept; followers off the matchup head and the card (a face means a pick: the Intent spec's choice A; B
  would be "Jordan's team" as words in the field); finals you've seen fold mid-week when there are two or more; the slate's chance from
  the line until projections give one source (BACKLOG 551).
- For the user, named: the chosen utility's white top rule on a schedule's pills sits beside "a white rule only ever on yours" (PFD's
  finding 7); Prime Time's own rule, left as it is.
- Left: BACKLOG 551 (projections, first), 552 (someone not playing: the answers read 404s, plainly wrong 5 stands for them), 553 (a
  team's season and Pick a few), 554 (the deeper levels and unshot moments), 555.
- Rests on: docs/design-round/piece2-brief.md, -intent.md, -pfd.md, -critique.md, -pfd-eval.md, -cold-read.md; redesign-map.md,
  "Piece 2"; the story https://claude.ai/artifact/3LCKBKq6DjKyrS7GQ1UmuE.

## 2026-12-19 · Piece 2b: projections from the line, and the slate for someone not playing

- **A game's numbers come from one source, its line** (the lane's call; the prompt asked to choose and say why): each team's chance,
  its projected score and the total. Not the players' projections summed: every listed game has a line, a team's points aren't all a
  projected player's, and a score and a chance from one line can't disagree. ESPN's predictor only where a game has no line. Players'
  projections (Sleeper) stay a player's: the leaders' projected yards.
- **"On pace" is so far plus the projection for the time left**, not a straight extrapolation (a first-minute touchdown isn't a pace
  of 210).
- **The slate's rows keep record · chance; no projected score** (the lane's call, the user's to overturn): the line said once a row.
- **A projected total in whole points**, "44 or 45" when it sits on the question's own line (the cold read: a half read as a betting
  line); a later half says no projection until it's under way.
- **Someone on the couch who isn't playing reads a couch game's questions seatless** (answering still needs a seat), and a team they
  tap joins with that pick, the Call it's way (the prompt's ask); no Undo for the join itself.

## 2026-12-19 · Piece 3: finding a game to join

- **Undo on a join from the slate takes the seat back out** (the main session's ask; human guards): a first pick by someone not playing,
  the plain Join and Join with the likely winners each carry Undo for 10 s, which removes the pick and then the seat (Leave this game:
  a seat that joined before the first lock, or late and catching up, goes whole). Chosen over asking first: the engine can remove it.
- **Home's door is the word Games** (PFD R6: a bare + read as add; the cold read: "Play" read as playing the episode). The user's to
  overturn (PFD's pick was Play; Games is also a show's tab).
- **The door's sheet is Games: Join in above Start a new game** (Intent): shows first under their art, then the matchups a couch game
  still takes you on (piece 2's row, bare), then longer games. Every row opens; nothing picks there (Intent's B, the default; A, picking
  in place, saves a tap: the user's to choose).
- **One name per game by what you do** (lib/sports/play-name.ts): Who wins, This week's picks, Build a team, Score grid; no maker's
  name. Built on this piece's screens only; the gallery's names are the user's call.
- **The show join sheet stays as it is for now**: its restructure (two short choices in place, no sheet on a sheet, no footnote) is
  first in the next session's census.

## 2026-12-19 · Session 9: the show join in place, and the census's verdicts

- **A show game is joined on its own page** (BACKLOG 558; join-shape.md): the watcher's Join tab holds the join itself; Games' rows open
  the page, as its matchups open theirs, never a sheet on its sheet. Doors that aren't a sheet keep one, with the same part inside.
- **The ways in say their outcome, and the likely one is yellow**: Start at Ep N when you've seen what's out; Catch up from Ep 1 when
  you're behind, Start then tagged "Spoils Ep 3–5". No icons (a play triangle read as playing the episode). No footnote on the honor
  system: catching up is said as "Ep 1–5, one at a time".
- **The join's ruler means what Tonight's means**: your face over the last episode you've seen; other players only where they've
  watched (own pace), never at the game's next episode (the cold read: the sheet and Tonight's ruler disagreed).
- **Undo leaves no trace**: a late joiner none of whose episodes has results leaves whole (GhostLogic.yetToPlay, freeSeat; not in a game in
  stages); an ask-first game's let-in stands again; the join's notice to the players waits 12 s and goes only if they're still in.
- **The census's order**: the stats panel and the watch along stay next, then Home (piece 4), then the census's restructures as 5a-5e,
  shows first (census.md). Read from the brief's "shows first, after the stats panel and the watch along ..., then Home": the main
  session's to reorder.


## 2026-12-19 · The census's three questions, settled by the user

The user, 2026-12-19 1:55 PM, verbatim (relayed by the redesign lane's main session): "go with your recommendations on all three."
- **One name per game**: the game's own name everywhere ("Lineup League"); its kind ("Weekly Lineup") only where a kind is chosen (Start a
  game's gallery). A sweep of every screen that names a game, in Home's piece; anything built before then names a game by its own name.
- **The couch's All games folds into Home's Games sheet**, so games live in one place (in Home's piece; its address redirects).
- **Start a game's gallery is redesigned fresh in Prime Time**: round 24's mocks aren't picked; their content rules stand (your own
  options everywhere, settable questions, the AI first, airy). Its own piece in redesign-map.md's order, after Home.

## 2026-12-19 · Piece 3b: one stats panel, and the watch along's Stats tab

- **One part for a game's numbers** (stats-panel-intent.md): a head, three bars, View team stats in place, each team's players a tap
  away; the same part on the matchup and in the watch along. Row 1 is the forecast against the score; rows 2 and 3 the sport's two that
  lead, the same slot before (a season a game) and after (this game).
- **Takeaways, not Turnovers** (PFD A1, over Intent's Turnovers: the bar's longer half must be the better side); giveaways are read from
  the defence's side throughout (Interceptions, Fumbles recovered, Sacks). The user's to overturn.
- **One forecast word, "Projected"** (PFD A2): Projected score, Projected final live, "projected 24" under the final's score; More picks
  says it too, never "on pace". Forecasts sit a step down from the ink (the cold read took them for scores).
- **View team stats / Hide team stats**: the prompt's word for the user's reference, mirrored (PFD's More/Fewer was the alternative).
- **A team key before kickoff** (the cold read: two blue teams, no name on a row; the critique left it open).
- **Off the matchup**: the last five, the last meeting and the season's leaders going in (each has a home: the hero's record, the team
  page, More ways to play's answers); injuries move to the team's players sheet.
- **The watch along counts your moment, never the live box behind live**; box-only rows wait for the end. Plays opens first every time;
  the Stats tab hides the field strip so the panel fits above the seam.
- **Season averages ride the provider's cache, not the live proxy** (it re-asks every 4 s): the seed's "live proxy's keep-list" item
  became espn.ts `teamSeason` + cache.ts (12 h), on the matchup read.

## 2026-12-19 · Piece 3c: the show watch along in Prime Time, with Score it, typed

- **Every start is the show's own title card** (watch-show-intent.md, -pfd.md R1-R5): the key art in full colour as the field, the show
  and season, EPISODE N, the state as one slanted tag (Airs, Aired, On air, You left at, Together) in the same place every time.
- **Each way in says its outcome**: Start at 8:00 PM (still to air), Start from 0:00, Join live · 7:26 in, Join Riley at 12:30, Carry on;
  never one "Start Episode 6" for three different things. Until the episode's own read is in, a wordless place (the slow filmstrip).
- **What locks shows your picks as faces** (cast photos on their tribe's edge, each game by its own name, Change as a small action); a
  secret role's show (the Traitors) never colours a face (live-games.ts facesOf).
- **Score it, typed is way in B** (chosen for the user as the 2026-12-11 round recommended; the user's to overturn): the pill opens a
  panel over the bar with the box focused; tonight's stages as chips until something's typed; one read-back card a moment, read on the
  phone from the rulebook's own words (score-read.ts, no AI, nothing sent). Yellow only when sure; two or three equal choices when not;
  Note it for a moment no game tracks; "Who?" when nobody's named; chat when no one's named. The box covers the chat box while it's open,
  so there's one text box on screen (the round's assumption, kept).
- **A couch note is its own chat kind** (migration 0483, 'note'): its words, at its moment, reaching the couch as a comment does,
  never a result and never points. Track it? (a note becoming a tracked moment through the added-moments path with the maker's yes) is
  handed on.
- **No Stats tab for shows**: the cast card's Faces · Stats is the show's numbers at your moment (W3/W7); a tab would copy it.
- **The end asks for Reveal first** where results wait (BACKLOG 489): the reveal has its own GIF slide, so How was it? shows only where
  there's nothing to reveal. Your place there is in the ink, never yellow; "Couch draft · final by noon" is a tag, not a sentence.
- **Tonight with nothing scored shows the night's stages as quiet slots** (REWARD –:––), each a door to scoring it; no sentence (the
  main session's catch).
- **The chat's couch lines** (shared with the sports view): the panel, the name in the person's colour; yours the chosen lift. Never the
  chyron's tint (yellow is only the move).

## 2026-12-19 · Piece 3d: Score it, add or fix, and two of one stage an episode (BACKLOG 569)

- **An episode holds a stage as many times as it happens**: every one-answer moment has the vote's instance (Immunity 1 and Immunity 2
  as Vote 1 and Vote 2: live-results.ts momentSlot). Two winners are two answers, never a split; one person winning both counts twice
  in the draft (research's checklist can't say so yet: BACKLOG 570).
- **The words before the tap**: once a stage has an answer you've seen tonight, a save is Replace Cristian (Riley's · 8:30) or Another
  immunity (2nd tonight), equal, Another always on the right (score-it-add-fix.md, PFD). Never a guess which.
- **Another leads only on the episode's own shape**: the season's finale, where this show's earlier finales had two winners of that
  moment (score-it.ts `twice`, from research's results). Then Another is yellow and the stages row shows the 2nd tile once the 1st is
  seen, after every stage (the vote between them comes first).
- **See first** (Intent over the first draft): an answer to the stage that's still covered for you is opened before yours goes in, so
  yours never silently replaces one you haven't seen. The cost (a hold when two people score the same immunity) is the spoiler rule's;
  the user's to overturn for "save at once when they match".
- **Same one**, not That's it, on the typed card; never yellow. **No Replace against research's** answer (one it contradicts stops
  counting anyway). **Replace Cristian with Danny** on the sheet's save. A fix's toast Undo reads **Put it back**.
- **"idol" with nobody named** offers the moments the word can mean (got one, played one, had one used against them), then the cast's
  faces in a row that stays (tap another to change; Back to the moments), then Score it. The person is never required in the line.
- Not quite and Done leave the stage sheet: its two outcomes say what they do.

## 2026-12-19 · The watch along's layout round: the chat gets the room (BACKLOG 572)

- **Three layouts, built side by side, the user picks** (the main session's 4:45 PM ask; the story: https://claude.ai/artifact/1ehjqmnbzMzAieJMx2rzF9). A the dock, B the
  stream, C tabs, on the real show and sports watch alongs behind a dev-only switch (`gys_wa`); today's split stays the default and
  production's only layout until the pick. Recommended: **A**, which every check picked (critique 26/40 against 22, PFD 68 against 52, the
  cold read).
- **What any layout keeps**: the header, the bar, Score it's foot and the landed plate as they are; the chat never resizes with the
  games' count; a moment lands in the chat as a card at its time (B's, folded into A).
- **The chips** (A, and B's ribbon): one connected panel that never scrolls; your place in each game as the big italic number, the game's
  mark and its colour along the chip's foot; three at most, then "+N More"; the order holds still (a game behind the token that just
  changed takes the third place for 8 s); a change rolls the number and says "+1.5" in green for 8 s, and the moment's line says which
  game. The cast's chip last, and only up to three games. One game is one wide chip with its name.
- **The moment's line** (A's second row) leads with its stage as a quiet caps tag; a call waiting on you takes it over, its Answer a
  plain small action (never a second yellow).
- **Sports in A keeps the field on screen** (the checks: the strongest sports glance), with one row under it: Plays, Stats, your games'
  places. The user's to overturn (field only in the Plays sheet).
- **Reddit: no login, voting or replying through the app** (the user, ~4:50 PM: "log into reddit so we can upvote and maybe even reply";
  Reddit's Responsible Builder Policy allows no voting or posting through its API outside Devvit). Each comment's mark (its upvotes and a
  small arrow out) opens it on Reddit, in its own column, no words. The sub says itself once per run of its lines as a quiet tag with an
  orange dot: the couch's lines are the louder voice. In every layout, today's included.

## 2026-12-19 · Piece 4: Home (shows keep the hero, one name per game, All games in the Games sheet)

The round: [home-intent.md](home-intent.md), [home-pfd.md](home-pfd.md), [home-shape.md](home-shape.md); the check: Impeccable's
[critique](home-critique.md) 22/40 before, 26/40 after; PFD's [evaluation](home-pfd-eval.md) 48 before, 64 after (scored before the
batch); the [cold read](home-cold-read.md). The story: https://claude.ai/artifact/JigwZAKpfswNUCfRZRCfby.
- **The hero is a show**: on air now, then results to reveal, then a show move, then the soonest airing; a sport leads only when no show
  can (nextShow/heroOf). The plate names its game ("Couch Cup · Due Mon 8:00 PM"); a move for an earlier episode than the one airing is
  tagged by its lock's day ("MON") so the head's "Ep 6 · Tue 8:00 PM" stays together (the critique's choice 1a; one Ep, PFD R1). The
  more line names the next game ("Also Pool Party and 1 more"), never "+N" (points only: PFD R14); it counts games, as the sheet's dots.
  In no game on the show and a couch game takes you: "Join Lineup League", yellow. The couch's count left the plate (it read two ways).
- **Intent's open questions, settled with its recommendations** (the lane's call, the user's to overturn): the show on air leads over
  results waiting on another show; This week only (bingo, calls, polls, trivia) stays on each show's own tabs; someone with no sports sees
  no sports on Home and one closed Sports row in Join in, **except the presence line**, which the user's 2026-12-06 rule keeps, worded as
  their own example ("Riley is watching the NFL", never the matchup).
- **Home's cuts** (the grandma bar): The couch is watching, the You all watch card (now "+ Start a game" / "+ Make it a game" on that
  show's band), the grow note, the foot, More on the couch's All games row and asides, "Where everyone is", the dashed Add row (now "+
  Add" in Your shows' head). 3.0 screens to 2.1 (Alex), 2.7 to 1.9 (Casey).
- **The couch's All games is the Games sheet's Your games**: shows under their art, a row a game with your place in white ("tied 2nd")
  or the move and its lock with the needs-you dot; sports under their own head, a row a matchup ("Your 5 picks") and a row a longer
  game, three then More; every move Home counts has a dotted row, another couch's game included (the critique's choice 2a). Then Join in
  (each show game's verb line, "join" or "ask to join"), then Start a new game with your shows first. /home?page=break opens the sheet.
- **One name per game** (ownName in src/new/games.ts; playName for shows): every player screen and Backstage's toasts; the kind only in
  Start a game's gallery. Episodes' lines and the plaques carry the name from the server.
- **The strip** carries every game you play tomorrow (strip.ts); its lead tile keeps its game count (the user's own earlier ask, over the
  spec's "no counts"). **The guide's sports** say the matchup over its week, a league's week the league ("NFL · Week 12").
- **gameMark's palette**: six content hues, no gold (a second yellow) and no red-pink (Live's) (BACKLOG 572 (4)).

## 2026-12-19 · Piece 5: Your settings, restructured against the grandma bar

The user (2:45 PM, relayed): "user settings also isn't very intuitive nor passes the grandma who can't open a pdf benchmark"; the
census's keep verdict overruled. The round: [settings-intent.md](settings-intent.md), [settings-pfd.md](settings-pfd.md),
[settings-shape.md](settings-shape.md); the check: Impeccable's [critique](settings-critique.md) 18/40 before, 29/40 after; PFD's
[evaluation](settings-pfd-eval.md) 48 before, 73 after (both scored before the batch); the [cold read](settings-cold-read.md).
- **One page of the controls themselves**, grouped by what people come to do, each preset to the likely answer: You, Notifications,
  Spoilers, Appearance, Your couch(es), Your shows, Watch along, Account, Help, Sign out. Only lists (your shows, your phones) and typing
  (a name, a password, a report) open a page or a sheet. The When results show, Privacy, Notifications and Your account pages are gone;
  their addresses (`?page=notifications|results|privacy|account`, `?open=appearance`) paint the page with that group under the bar.
  Seven pages became one scroll: Alex's first view 98 words to 57, Casey's 94 to 59.
- **Notifications:** the plate, the one yellow, while nothing reaches you: "This phone gets nothing", Turn on notifications, No thanks
  (it never asks again on this phone; the cold read read "Not now" as "later"). Else On this phone, a switch. The kinds and Couch chat
  show only once a phone of yours gets them, so nothing reads as on and off at once (**reverses Round 1's "drawn off, Chosen"**: the
  user's to overturn); while this phone is off, the kinds' panel says which phone gets them, set apart. "Results" is "Results are
  ready" (one name in moments.js: the show's sheet says it too), so it never reads as Spoilers' Episode results. The couch kind is "New
  games, watch alongs and polls". Couch chat sits three across, **Skip possible spoilers said "Skip spoilers"** so it fits (the toast
  says it whole; the critique's choice 1, the user's to overturn). Invites always come, unsaid.
- **Spoilers:** Episode results and Sports scores, After you've watched preset; Straight away asks first, and **Live now asks too** (a
  live score can't be unseen either). Held games: two, then "N more held".
- **Your couch:** "Share how far you've watched", its line the outcome by name ("Casey and Riley see you've watched Ep 5 of Survivor
  51"); hidden shows under it; each couch a door to its sheet (Leave lives there); no couch: Start a couch or join one.
- **Your shows** has its own heading over one door titled by the shows (the critique's choice 4: under Your couches it read as a
  couch); its page lists shows only, TV first, sports under their head, each line what's set there; games are gone from it.
- **Asks** (Straight away, Live, Sign out, Remove picture, the older design, another phone's Turn off, Sign out everywhere else): in
  place under the control, two equal outlined buttons, the keeping one first, scrolled into view and focused (the critique's choice 2,
  PFD R18). **Sign out** is quiet and last, and asks. **Switch to the older design** asks (the critique: a thumb slip changed the app).
- **Account:** Change password gains **Forgot it?** (the account's own email gets Better Auth's reset link; else it asks the site
  admin through Report a problem's route): no backend change. The classic design row lost its passed "Until December 16".
- **Shared parts:** one switch look everywhere (on: the knob right with a tick, on the ink at 40%; never a white bar), Segmented and
  ui/parts' Chip on the `chosen` lift, PageSection's heading italic, sheets' Close and Back and the toast's Undo at 44 px.
- **Kept as it is, the user's to change:** the name your couch sees is your sign-in name (a free name would change every seat).

## 2026-12-19 · Piece 6: a game's page by type, Weekly Lineup and Survival Pool first

The user (2:45 PM, relayed): "make sure all game (or at the bare minimum the most popular game types) are well respected in the UI (meaning
each tab and visual card in the game's view is intuitive and contain the proper game details a player would desire)". The most played
show game types: Weekly Lineup (production's real three leagues hold one of each of Weekly Lineup, Survival Pool and Outlast; this lane's
database, fixtures only, holds 12 lineup games with 43 seats, 9 pools with 31, 3 Outlasts with 8), then Survival Pool, then Outlast. The
round (Intent games-intent.md, PFD games-pfd.md, Impeccable games-shape.md) took the first two; Outlast and the draft board are next.

- **The header** says the game in a newcomer's words ("Start 3 each episode · most points wins", "Pick who stays each episode · longest
  streak wins", "· 3 lives · last one standing"); other kinds keep their two words until their round. Its chips keep only what changes an
  episode's points (Captain, ×2, the cut, bounties): "Blind draft" and "Waivers" are history or shown where they're owed.
- **The plate is the one home for your place:** "Tied 2nd · 21 pts · 1 pt to catch Jordan", "Tied 1st · best streak 5 · with Riley and
  Sam"; no "of 4"; Standings no longer repeats it.
- **A pool's face is the pick:** everyone still in, four across under their tribe, in the cast's order; a tap saves at once and the toast's
  Undo puts back what was there (a pick cleared whole: `moves.unpick`); used ones stay in place, dimmed, "Used Ep 3"; yours is the chosen
  lift with "Your pick", and the head names it. No rule, sort line, Pick/Stats toggle, "0×", "3 more" or Choose who stays. A blind pick, a
  second pick or several a week keep the button.
- **A lineup's Swap and Start work in place:** the first tap lifts a row (Cancel), the other side reads Bench or Start, the second tap saves,
  Undo in the toast. Due with a full lineup shown, the one yellow says who starts ("Start Jelly, Eric and Cristian"); set, Best lately's swap
  is one outlined button while it's better ("Start Ori, bench Cristian · more points lately"). Presets and stats is gone; a captain, blind
  backups or group slots keep the sheet (Edit lineup).
- **Your season** is one door under the move (a spark and "+1 Ep 5"; a pool's last pick ticked or crossed), in place of the recap row and
  Week by week.
- **Scores:** one tag, the one the rows can't say ("Only one · Sam started Jenna +4.5"); a chevron for "vs you"; your row says why only for
  who scored and "Bench · Ori +2"; no foot sentence. **Standings:** no legend under the grid, You in white; a pool's ladder without its
  ticks, "Best streak" over the column, "Run ended Ep 5" where it differs.
- **Prime Time leftovers fixed here:** night tags never yellow or red (the quiet tag), the stat table's chips and the YOU plate off white
  (the chosen lift; the ink's top rule), small actions 32 px in a 44 px target, the due dot only off its own tab, square corners.
- **The user's three choices, made one way each (theirs to overturn):** the pool's faces in tribe order with nothing under them (not
  safest first with a number); others' benches one tap down in You and them (not under every row); the lineup's suggestion on (not
  none). Shape's three: an in-place swap while due saves at once (built), the used face stays disabled (no toast), the due head says
  "Locks" (built) rather than "Due".

## 2026-12-19 · The watch along's overview (BACKLOG 572)

The user (~8:35 PM, relayed), on the layout round's A, B and C: none of them. "with sports it's very important that the field components
are always shown. There a a number of game types where we need a quick reference up (show what our picks were, our lineup, predictions,
etc) That's why I leant with the split view. With shows it's also very important to have the cast quick reference component."

- **The pick: T, "yours over the cast"** (wa-overview-intent.md), tested against the main session's proposal (P: every game's marks on
  the cast's faces) and a lens (L: the chosen game's people at the head of the rail). P stops meaning anything by 6 games (12 to 16
  marks on 13 faces, six hues needing a key) and breaks the user's 2026-12-02 "don't mark players at all"; L pushes the face book off
  its own rail. T keeps both "very important" things whole: Yours (a chip a game with your place, the Calls chip pinned, the chosen
  game's people) over an unmarked cast rail; sports' field in the rail's place.
- **The split stays and opens at the overview's own height** (never a cut row): three stops (compact, the overview, open), kept per
  person and kind; a door opens its part for one look. The chat gets about two thirds of what's between the bar and the foot (51% of
  the phone at 1, 3 and 6 games against today's 30%; 58% at compact).
- **From the check** (critique 22 to 28/40, PFD 51 to 69/100, the cold read) **and the main session's read, one batch:** chips say a
  word of the game's name and your place, never two letters ("codes she has to learn"); a tie is "1st" on the chip and "Tied with
  Jordan" on the row ("T1" read as Team 1); the row says one short fact, the chip names the game; your bench tonight after your
  starters, dimmed; the row in the cast's order all night; the Calls chip's line empty until a call is decided, every waiting call an
  Answer, the Calls chip inside the chips' tablist; a change's "+1.5" beside the place for its 8 s (the green rule under a chip read as
  a second tab chosen); the call's countdown ring and Score it's count no longer yellow or red; the chat's Answer outlined in the ink;
  the card's "Draft" is "Early", its places "1st", your row the `chosen` lift (its yellow You gone: BACKLOG 568's card); "Scored by
  you"; "Out Ep 5"; the rail fits "REWARD"; Tonight before the cast card; a door opens to 80%; a short chat run starts under the seam.
- **Made one way each (the user's to overturn):** compact folds the people row and keeps the cast or field (not the other way); both
  sports sides underlined when your games picked both (alex: the Eagles in Call it, the Jets in Pick'em); the Calls chip counts your
  right calls; the chosen chip kept per season on the phone; the old 60/40 share not carried over.
- **For the user:** a quiet dot staying on a changed chip until the panel is next touched (the slow glance), and a buzz of its own for a
  change that moved you; Yours as a lower third over the foot instead of on top; the moment card as the one slanted Prime Time graphic in
  the chat.

## 2026-12-19 · The watch along's overview: the user's answers, and sideways swipes

The user (~11:00 PM, relayed by the main session), on the overview's two open questions: "dot yes, no buzz, keep people at the top.
Still open to changes because I'm not entirely sold on the top layout because its a bit cluttered. Tho we can move along for now"

- **A changed chip keeps a quiet dot** until you next look at the overview (the slow glance).
- **No buzz** when a change moves your place.
- **Your people stay in the overview at the top**, not as a lower third above the chat box.
- **The top is "a bit cluttered"**: the game-type plan's lane 1 (docs/PLAN-game-types.md) takes its decluttering, judged with both
  benchmarks and the catalog's glance sizes (the chip is the lead's glance and nothing else; the row one fact and your people).

The user (~11:05 PM, relayed): "keep going. Also keep in mind I'm open to horizontal swipe scrolling if it's clear that that ability is
there. Only if you conclude it's a valuable option". Swiping is allowed where it earns its place and is plain to see (the next card
peeking, a pager or dots, arrows), never a hidden gesture. The verdicts by place are the catalog's `SWIPE` (game-types-catalog.md,
"Sideways swiping, by place"): try one card a game on the watch along's overview (the chips and the people row as one row, the next
game peeking, a pager), yes on Scores' episodes and head to head's weeks and on the win or end card, keep the cast rail, the field, the
score strip and the reveal as they are, no on the tabs, Home's hero, the Games sheet, Tonight and the bell.

## 2026-12-19 · The game-type plan: the user's five answers

The user (~11:20 PM, relayed by the main session), on the plan's "Open for the user" (docs/PLAN-game-types.md): "go with your picks on all
five, keep going".

1. **Sports (lane 6) run after the show lanes** for now, and beside them once the user upgrades the plan.
2. **A champion plate on Home for a finished season stays until the next game on that show starts,** and the person can dismiss it.
3. **"Ep 6" at the glance size** (a chip, a plate, a row, the bell, the push), "Episode 6" everywhere else (TV guides use "Ep").
4. **Head to head's first read, as built:** this week's matchup while it plays, your place between episodes.
5. **The watch along's top:** the user picks on lane 1's real renders of both (today's chips and row, decluttered, and the swipe
   pager), as the plan says.

## 2026-12-20 · Lane 1, part 2: the redesign's two release checks, and the watch along's three fixes

The user's reports of 2026-12-19 (relayed) and their release gate ("As long as the fix is included (or we ensure the bug doesn't exist
in the redesign)"); the shape: [l1-release-shape.md](l1-release-shape.md). Decided in the session loop (no way to ask), the user's to
overturn on the renders:

1. **A due move opened from the show's screens is a run of sheets** (src/new/show/moves-run.tsx, moves-run-store.tsx): the strip, a
   card's yellow chip or a due row of the moves list opens that move's own sheet (the lineup, the pick, the questions, or a replacement's
   claim, now a sheet over the screen: waivers.tsx ReplaceSheet), never the moves list, the game page or Waivers. Saving says "Saved ·
   next: Pool Party" and the next due move rises after 360 ms (120 under reduced motion), a layer over the page taking every tap between;
   the last says "All set for Ep 6" and the strip settles. The sheet's run line: the beat dots, "1 of 3", "Next: Pool Party", Skip. Any
   other close (X, swipe, scrim, Back) ends the run where it is; a lineup closed that way still keeps its changes. A Save with nothing
   changed counts as a yes. The strip's own-pace answers and pace-plate's "Make my moves" no longer push the game page (`?to=move` gone
   from the strip; goToMove opens the questions sheet). Draft rooms and Call it keep their own ways in; a sport's strip is unchanged.
2. **A reveal's wait:** the pressed Yes keeps its colour and a band sweeps across it (new.css .nd-sweep, 1.1 s on the house ease-out,
   none under reduced motion); Not yet and the X disabled and looking it; scrim, swipe and Back ignored; the screen kept awake. The
   reveal is written behind the ask and drawn under it before the ask goes: own pace from the catch-up's own answer (the reads catch up
   behind the cards); airing through reveal-prefetch.ts (the ask's Yes, and Tonight's "Seen it, show me" card, which holds the page under
   a layer while it waits), so the reveal screen never opens on its "Episode N" loading frame. A failure is said in place ("Didn't
   reveal: ..."), Yes turns "Try again", everything free again; the two failures with their own ways (no results yet; a team to pick
   first) keep them. Left: the multi-episode step-through's guard (step-through.tsx StepGuard) still opens the reveal unwritten.
3. **The watch along:** layout B's track measures each card from the first (it read offsets against an outer ancestor and settled on the
   last card); the door's "Compare with someone: tap their row" is a "COMPARE WITH" face group, preset to the person just above you (1st:
   the one below), the rows no longer tappable; the cast rail's boxed opener is a plain 16 px chevron over the rail's fade, the rail's
   height its target.

## 2026-12-20 · Lane 1, part 3: the step-through guard's wait, and Tonight's card

From [l1-views-shape.md](l1-views-shape.md) §1 and [l1-release-shape.md](l1-release-shape.md) §2; decided in the session loop (no way
to ask), the user's to overturn on the renders:

1. **The one-at-a-time guard waits like every other reveal ask** (step-through.tsx StepGuard; part 2's leftover (a)): playing, its Yes
   (and the picker's Reveal in turn and Skip) writes the reveal while the guard waits (reveal-prefetch.ts), the pressed button sweeping
   (reveal-ask.tsx BusyYes, which gains `off` for the guard's other reveal buttons), Not yet, Up to, Back and the X blocked, scrim, swipe
   and Back ignored, the screen kept awake; the reveal opens on its first card and the guard goes under it 340 ms later. A failure is said
   in the guard, the pressed button "Try again". A show you only watch keeps its old way (the mark moves first, with Undo). The release
   check gains `check-reveal-wait.js --path=steps` (sam two behind; 5 fail on the old guard, all pass).
2. **Tonight's card** (board.tsx `BoardCard`, replacing the grid row): the shape's 112 px card, built as specified, with these calls:
   - **Before the start stays on the board,** not moved to an Up next: Tonight has no list of games under its episode block, and a
     card with no place ("Starts Ep 6 · 4 playing", who's in) says it plainly where people look for their games. The user's to move.
   - **The finale line is "Finale next · <the lead's fact>"** ("Finale next · 6 points ahead of Jordan"): the composer can't say "you
     win if Jenna wins" yet (no finale scenarios reach the glance: the shape's A2 fallback), so the fact keeps where you stand.
   - **The draft folds the people line** (66 px): "your picks so far" needs the draft's picks on the games read; it says the draft's
     line alone until lane 3's draft board brings them.
   - **A game of questions folds it too** (no people for that kind: its family lane fills it, "4 of 6 right").
   - **A watcher's pool shows each run as a count** ("5", or "Out"), longest first: "+5" read as points.
   - **The opened card:** the standings after the episode (you, the leader, your neighbours, up to six, "All 8" as a door), each row
     opening that person at the episode; the episode's plays as the page draws them (their places still "1", "2": BoxBody's, lane 2's);
     the door. An ended game opens to its final standings and the door; the season's line and bests wait for the end card (part 4).
   - **The due move** is a needs-you dot before the name (the move itself is the strip's: one yellow a screen).
3. **The Games tab card** loses its two-word kind and its yellow goal: the lead's line in the ink ("Tied 2nd · 1 point behind Jordan");
   head to head's Versus says "Tied 2nd", never "T2". Its due chip still starts a moves run.
4. **Archived games are off Tonight** (night.tsx YourNight).

## 2026-12-20 · Lane 1, part 4: the Games sheet row, Home, the bell and push, and the reveal

From [l1-views-shape.md](l1-views-shape.md) §3 to §6; decided in the session loop (no way to ask), the user's to overturn on the renders:

1. **The Games sheet row says a game as Tonight's card does** (start-game.tsx YourGames): one shared rule, modules.ts `cardWords`, for
   both, fed on the sheet by the couch's hub read (couch-hub.ts `glanceOfStanding`: the composer's lead over the game's seats at your
   mark). The hub's standing now keeps each game's lead (from its compiled page) and each seat's lives, record and out; a card kept from
   before them falls back to the game's flags (head to head, co-op, a pool's streak, else points), so no card format change and no
   remaking every card at the release. A due move keeps the place chip on the right, the dot before its words. A show's ended games stay
   on the sheet ("You won", "Jordan won" with your finish); archived ones fold into "Archive · N games" under their show; a season whose
   games are all over is listed from your home's shows (the couch's games read lists only seasons that take joiners).
2. **The champion plate leads Home when nothing needs you** (hub/champion.tsx): with results to reveal or a move due, the next thing
   leads and the champions follow under it. It shows once every game of yours on the season is over at your mark, none archived, and no
   game on that show plays in another season; closing it is kept on the account (migration 0484, `user_settings.champ_closed`, the last
   50 seasons), with Undo. A watcher's form ("RILEY WON LINEUP LEAGUE") waits: the hub's games are only the ones you play.
3. **Home's held plate counts every game of yours on the season** ("4 games · every game at once"), the same count the push says, so
   a game on another couch counts too; one game is said by its name. **The finale's set plate** says the game and where you stand
   ("Couch Cup · 2 points ahead of Jordan"), the shape's A2 fallback until finale scenarios reach a glance.
4. **One draft grammar:** "Your turn in the draft" on the push, the nudge, the strip and Home (moves.ts's "Your turn to draft" went);
   the push's body says which pick ("Couch Cup · pick 2 of 5", the BACKLOG 471 fix kept). **The held push keeps the show** before the
   count ("Survivor 51 · 3 games · reveal when you've watched"): the title names no show.
5. **The finale push and a watcher's end lines wait for part 5:** the push's whole content is "you win if ..." (the finale scenarios
   at a glance, BACKLOG 576 (i)); a watcher's lines need the reveal of a show you only watch to reach the couch's games.
6. **The reveal draws a slide a game** (reveal-slides.tsx) in place of the first game's lineup, the other games' beats and one table:
   each game's own lineup, part and ladder; the change in words ("Still tied 2nd", "Ori survived", "You lost Carter" in Live Red); the
   slides start at the top (pt-6), not centred. At a season's end a winner's slide a game for every kind (the podium, "You won" green),
   then **"Your season" with each game's decisive numbers** ("You won · 40 points, by 7 over Jordan"; the main session's read of the
   frames) when more than one game ended. A reveal read kept from before draws the old beats; an own-pace reveal draws slides without
   a ladder (the catch-up read carries no table). The plan's three end slides a game stay on the page's end card (the shape's choice 2).
7. **A tie is the place twice on every board** ("1st", "1st"; cast-sheet.tsx placeWord), never "T1" (the cold read took it for
   "Team 1"; the main session's catch on Tonight's season so far).

## 2026-12-20 · Lane 6 (sports), part 1: a Pick'em and a Call it say where you stand on the glance views
- Decided by: the round's skills (Intent's spec l6-glance-spec.md, PFD's first view l6-glance-first-view.md), the build, one check
  (Impeccable 22/40, PFD 57/100, a cold read with 14 misses: l6-glance-critique.md, -pfd-eval.md, -cold-read.md) and one batch; the
  main session's read of the Games sheet (no doubled "3 hidden", logos not a stadium photo, the move on a due row).
- What: one words function for a sports game (lib/sports/game-glance.ts `sportGlance`: a Call it says your pick, "score hidden" or
  "result hidden" while you hide it, "You're winning · Eagles up 4" live, "You were right · Eagles won by 7" at the final; a week says
  "5 of 7 picked", "3 results hidden" while any begun game is hidden, then the composer's place grammar, then the end grammar), on the
  league's Games tab (a sport's Tonight: the pick out of the row's name; under a matchup's head the pick alone), Home's Games sheet (one
  game's two logos, the move when due, a matchup's picks in one line, due then on now first) and Home's sports rows (question games
  included, folded a row a matchup); the watch along's kicker never "N playing". A sports result carries everyone's `seats` (the gap to
  the person ahead), CARDS_FORMAT 6.
- Why: the spec's table and PFD's verdicts; the spoiler shield (a place from the seen games alone would jump when an earlier one is shown).
- Made one way, the user's to overturn: no place or tally while anything it rests on is hidden; "hidden" as the glance's shield word
  ahead of BACKLOG 556 (the pages still say "Scores held"); "up 4" without "points"; "score hidden" on a pick (the cold read read it as
  "my points"); a week's row keeps its art until a league mark exists.
- Left: BACKLOG 590. Rests on: the five l6-glance docs; the story https://claude.ai/artifact/2AYNbDxUNJY6MVRxQEjDQt.

## 2026-12-20 · Lane 6 (sports), part 2: everyone's lines behind yours; one name and one shield word a game
- Decided by: the user's suggestion (relayed, 2:25 AM: "having some faded lines of other players (or something similar) could help the
  user track there strength and compare at the same time"); one round (l6-graph-shape.md: Intent, PFD solve, Impeccable shape; the
  dataviz skill's emphasis form); the build; one check (Impeccable 27/40, PFD 67/100, a cold read with 11 misses: l6-graph-critique.md,
  -pfd-eval.md, -cold-read.md) and one batch; the main session's picks on part 1's four choices and its notes on the frames.
- What: a race graph (src/new/sports/race-chart.tsx; lib/sports/race.ts, tests/sports-race.test.js): everyone's running total, yours
  the one white line over a casing, the field one solid grey, the leader a step stronger, each line ending in its face and total (ties
  share a label, faces side by side; labels pushed apart), lines level at a point spread 3.5 px (inward at the floor and the top), a
  band from 9 people; a standings row lights its person's line in their couch colour. On the week's Pick'em page inside Standings
  ("Right picks, game by game", from the 2nd final), the rows' bars gone while it shows; on a sport's season page above the grid
  (points week by week; head to head, wins). While anything is hidden: no graph, and the Pick'em's Standings says who's in ("all 7
  picks in", else "5 of 7" a row), no places, no zeros. One name a game on every list (play-name.ts `sportsGameName`); "hidden" the
  shield's one word on the pages too; "game score hidden" live or final; Home's sports rows with logos (else the league's art), the
  live dot only beside words that say a game is on, "1 settling" under a final, a game by place with nothing scored off Home.
- Why: the spec's job (how the race got here and how big the gaps are; the rows are the table); a graph of the seen games alone would
  rewrite itself on Show (the glance spec's rejected "place from the seen games"); opacity stacks tied lines into a false leader.
- Made one way, the user's to overturn: a lit line in the person's couch colour (the main session agreed); head to head plots wins;
  a band from 9; no "tap a name" hint (no explaining; rows answer a press); white for yours where the show side's `YourSeason` uses your
  colour (the main session's to raise). The main session's picks on part 1: no place while anything is hidden; "hidden" everywhere;
  "up 4"; "game score hidden".
- Held back: no new display-caps titles before lane 1's type roles (the held Standings keeps its heading).
- Left: BACKLOG 590's part 2 note. Rests on: the four l6-graph docs; the story https://claude.ai/artifact/TSv51xt6zbTWDZxv89pwcT.

## 2026-12-20 · Lane 6 (sports), part 3: the season graph on a real season; your opponent's lineup all week
- Decided by: the main session's seven notes on part 2's and this part's frames (relayed 2026-12-20); the build on E3's taped 2025 NFL
  season (nfl-couch-own, Week 9) and the redesign world's football week; one check (Impeccable 28/40, PFD 69/100, a cold read with 13
  misses: l6-p3-critique.md, -pfd-eval.md, -cold-read.md) and one batch. The type pass waits: lane 1's roles aren't on `redesign` yet.
- What: the season race inside the season's card under its heading (SeasonGrid's `chart` slot), its ground the card's; the floor
  drawn 6 px under the data; head to head's Wins | Points (points for) on the caption's line; totals past 1,000 whole on the graph.
  The Pick'em race: each step its game's two logos in a capsule, away over home, the loser faded; a 20 px run of each person's line
  by their total (raceTone, RaceSwatch); "You" set like the other names; the held "Who's in" by name, no plate; the finals fold from
  what was final when the page drew. The results read counts a week's right picks seat by seat over its settled finals while the
  engine hasn't scored the week, so Home says the page's place ("4th · 1 point behind Jordan"). **A head-to-head week's card shows
  the opponent's starters before the lock** (week-view.ts lockedMatchup `open`), faces with positions under their name, unless the
  game's settings.hideStartersUntilLock is on (off by default): shows' Weekly Lineup too. A sport's last result drops "Fan hasn't
  caught up yet".
- Why: the user's "Don't hide picks until kickoff" (piece 1) and "picks shown as made" (the main session accepted the shared change);
  every fantasy app shows the opponent's lineup all week; the check's P1s (the switch over the leader, the white line as the axis).
- Made one way, the user's to overturn: the swatch by the total, not before the name (before it read as a dash, with an end dot as
  an arrow); the fold counts a hidden final as final; Points rounds past 1,000 on the graph only.
- Left: BACKLOG 590's part 3 note. Rests on: the three l6-p3 docs; the story https://claude.ai/artifact/U4psoazAByuBWzefdn6BfQ.

## 2026-12-20 · Lane 6 (sports), part 4: the push at a game's end, Show in a held row
- Decided by: BACKLOG 590 (a) and (b) and l6-glance-spec.md's table; the main session's three notes on part 3's season frames and two on
  the race graph (lane 1's cold read); the build on the redesign world (alex, holding) and E3's taped NFL season; one check (Impeccable
  26/40, PFD 69/100, a cold read with 25 misses: l6-p4-critique.md, -pfd-eval.md, -cold-read.md) and one batch.
- What: one push and one bell line at a Call it's final and at a week's last final, from the hourly sports job (matchup.ts
  refreshSportsEvents, game-pushes.ts pushSportsFinals), a game graded whole (results.ts resultForGame, every final counted), once,
  within 12 hours. The held line by default ("Bills at Chiefs is over · Your pick's result is waiting", "Results ready: Week 12
  picks · Your result is waiting"); the result for someone who sees sports scores or has shown every game it rests on ("You were
  right: Giants won · 23 to 20 · Riley had the Jets", "You won Week 12 picks · 5 of 7 right · Jordan 2nd"); the bell turns a held
  line into the result once those games are shown (push-core's pushSafe, notify-prefs.ts readNotes' safe.events), no second push.
  Show in a held row's slot ("Show score" a game, "Show results" a week; asked first, every held game of the row at once; the row's
  chevron after it; not while a move is due) on the league's longer games, Home's Games sheet and Home's sports rows. A held Results
  row says "Your pick:". Your team: Points and On bench columns, no key sentence, the stat line in two lines. The race graph: elbow
  leaders to a pushed label, the top number gone when the leader's label says it.
- Why: the spec's table (one push a week, one at the final, never per score); the no-explaining rule (the spec's held body "it stays
  hidden till you show it" cut; Your team's sentence gone); the check's P1s (a bare Show read as "open it"; a held pick read as the
  result; "Started 0" read as zero starts).
- Made one way, the user's to overturn: the held body without the shield's explanation; Show asked once for a week (on its first
  game); a held Home row drops "· game score hidden" beside Show score; the bench figure lit when it beat the start; rows under a
  matchup's head keep their head's say (no Show each).
- Not done: the type pass. Merging `redesign` into `redesign-sports` was refused in the lane's permission mode (and applying lane 1's
  globals.css hunk by hand with it); not worked around. Its before frames are shot at 1746edea (.ui-atlas/stories/game-types-sports/
  type-before, type-before-tape).
- Left: BACKLOG 590's part 4 note. Rests on: the three l6-p4 docs; the story https://claude.ai/artifact/Bbm1HfB2kJJs2qryi1xpxz.

## 2026-12-20 · Lane 6 (sports), part 5: one form of Show, the pushes before the locks, live scores, Hide starters
- Decided by: BACKLOG 590's part 4 note and the check's leftovers (l6-p4-critique.md, -pfd-eval.md, -cold-read.md); the spec's push
  table (l6-glance-spec.md); one Impeccable shape of the Show control; one check (Impeccable 29/40, PFD 74/100, a cold read with 30
  misses: l6-p5-critique.md, -pfd-eval.md, -cold-read.md) and one batch. The type pass still waits on the merge (notes.md: no word).
- What: one Show everywhere a score is held (scores.tsx ShowButton: the eye and "Show score" / "Show all", a 36 px outline in a 44
  px target, asked first, then a toast with Hide again; the Scores strip's eye its compact form); a block holding several held rows
  gets one head ("NFL · 3 scores hidden · Show all", HeldHead) and its rows keep their chevrons (Home's sports card, the Games sheet);
  a live matchup's head carries Show once; the Results list's held rows lose the eye-off mark. The bell's sports final is a flag
  (sportsFinal), never a trophy. Pushes before the locks (pick-pushes.ts, from the hourly job): picks open, a pick left, a Call it
  due, each a reminder, once, gone from the bell when its lock passes. Live scores in the glances ("You're winning · Eagles up 4";
  a matchup's row "5 picks · Eagles lead by 4"). Hide starters until kickoff (a show's: until the episode starts) in Start a game's
  More rules and a game's Settings, off by default.
- Why: the check's "one act, four forms" and three stacked Show buttons; a mis-tap's easy undo (the user's rule); "You were wrong"
  under a trophy; the spec's picks-open and one-pick-left lines (db/reminders.js never reminded a sports week's picks); "under way"
  after Show said nothing.
- Made one way, the user's to overturn: Show all without a number (the head or the row says how many: "Show all 3" read as rows);
  the picks-open push waits for 9 AM to 9 PM in the East unless the first lock is within 12 hours; a pick-left push in the two hours
  before the next unpicked game; a block's head only when it holds two held rows or more.
- Left: BACKLOG 590's part 5 note. Rests on: the three l6-p5 docs; the story https://claude.ai/artifact/P9Q8smDyCBx1PBppAvLg6D.

## 2026-12-20 · Lane 6 (sports), part 6: S3's week as one named table, projections in the matchup sheet, Settings in football words
- Decided by: BACKLOG 590's part 5 note and its (g) S3; one Intent → PFD → Impeccable shape (docs/design-round/l6-p6-s3-shape.md);
  one check (Impeccable 29/40, PFD 75/100, a cold read with 37 misses: l6-p6-critique.md, -pfd-eval.md, -cold-read.md) and one batch.
  The type pass still waits on the merge (notes.md: no word).
- What: a sport's head-to-head week on the game's page reads as one table, slot by slot, each starter's face, surname and #number
  (game-week.tsx PairStrip; a show's lineups of four or fewer keep their faces), under smaller heads with each side's projected total
  ("117.7 proj", muted) and the state line's "You're set · projected to lose by 16.6"; a row under it opens the sheet ("Each player's
  projection ›"). The matchup sheet's rows carry each player's projection (muted, the pair's higher in bold) and his number and projected
  stat line ("#17 · 246 pass yds · 2 pass TDs"), Projected | Actual once the projections' week is played (Segmented), a tick at the
  projection on Actual's bar, green once passed; its subline in a sport's words ("each starter locks at his game's kickoff", "N of your 9
  still to play", "Wk 9's results are held for you"). Data: CastFace.projStats (StatsLogic.projectedLine, display only) and
  GameView.projFor (the week the projections are for: shown on no other). Settings: the lock row at kickoff, the bench line's "can't play
  (out, or on a bye)" and no "Since" before the game's start, "Changes start with Week 12", "No replacements" without a window. The
  bell's join line by the game's one name (sportsGameName); a fourth face, not "+1"; a live total pick's running points ("31 so far");
  the game's sentence never cut inside a bracket; an athlete's #number on Your team.
- Why: the before frames' 18 unnamed faces (the surname-and-number rule), the sheet empty before kickoff, BACKLOG 472's "scroll thru
  projected individual stats, then toggle actual", the check's P1 (TV words in an NFL game's Settings), the main session's two notes.
- Made one way, the user's to overturn: no per-player points on the page's table once played (the shape's option A; B puts a 15 px number
  at each row's end); a projection muted everywhere (PFD R1 over the shape's "full ink"); the switch drawn only once the week's played.
- Left: BACKLOG 590's part 6 note. Rests on: l6-p6-s3-shape.md and the three check docs; the story
  https://claude.ai/artifact/6NLbaSgUZeVDajHqvmhsvn.

## 2026-12-20 · Lane 6 (sports), part 7: the part 6 check's leftovers on S3's sheet and page
- Decided by: BACKLOG 590's part 6 note and the main session's four notes on part 6's frames (the white Show plate, the two
  explaining lines, "Tap a pair", the cut stat line); one check (Impeccable 31/40, PFD 78/100, a cold read with 29 misses:
  l6-p7-critique.md, -pfd-eval.md, -cold-read.md) and one batch. The type pass still waits on the merge (notes.md: no word).
- What: a player's line in a box score's words in the sport's order ("246 pass yds · 2 pass TD · 0.7 INT", "1 FG 40-49";
  lib/sports/box-words.ts, tests/sports-box-words.test.js), both sides of a pair on the three stats that score most between them;
  a played week's Actual rows carry that week's line (CastFace.statsOf), "No stats" for a starter without one; names in condensed
  caps on the sheet; a chevron under each slot for the "Tap a pair" sentence; the Projected label sticky; the bench by lens
  (projected, or no number: never a season figure in a week); the held week's sheet has the page's own Show
  (sports/week-show.ts); the page's held Show is the reveal's yellow (plain while the move's due), its explaining line gone, "Set Wk
  9's lineup" for "Not seen the scores yet? Change your lineup"; a week an opponent still plays at their own pace is a lead, not a
  result ("Ahead of Fan · Not final: Fan can still change theirs" on the plate and the sheet; no W chip); a sport's sheet in one
  decimal without a plus; the played bench muted; Change your lineup in the sheet while any starter is still to play.
  sports-types-shots.js frames a sheet whole by its own scroll (matchup-S3-last: a played week's sheet).
- Why: the part 6 check's P1s and P2s, the cold read's first miss ("Beat Fan" beside Fan's held week), the main session's notes.
- Made one way, the user's to overturn: "Set Wk 9's lineup" as a link rather than the lineup's swaps in place (the table above is
  the held week's; swaps there would read as last week's); records still count a week an opponent can change (the engine's table:
  BACKLOG 590's part 7 note); "No stats" without the reason (a bye or out isn't in the view for a past week).
- Left: BACKLOG 590's part 7 note. Rests on: the three check docs; the story https://claude.ai/artifact/YNzyjc71WcpF2xXsifJPxy.

## 2026-12-20 · Lane 6 (sports), part 8: S3's live week
- Decided by: the shape (l6-p6-s3-shape.md's live state) and one check (Impeccable 29/40, PFD 76/100, a cold read with 22 misses:
  l6-p8-critique.md, -pfd-eval.md, -cold-read.md) and one batch. The type pass still waits on the merge (notes.md: no word).
- What: the data first. The tape's mid-week view had no lines because the shield held them (every zt seat hides sports scores; at
  own pace "Sports scores on" isn't enough, only a Show locks a seat in live: guard.ts seenThrough). Now the stamp carries a week in
  progress's game states (score.ts stampOf `states`, StatsLogic.stamp `statGameStates`, dropped past a mark like the lines), and the
  view has `weekLive` (both sides' points so far, each starter's game: pre with its kickoff, live, final, bye, held for a game begun
  after you showed the week) and `weekBegun` (a week under way held for you, its begun games for one Show: game-view.ts). The block:
  points at score size with "113.3 proj" under, LIVE with the dot or "Next kickoff Mon 8:15 PM" in the tag row, a live dot in the
  centre and on a playing starter's face, "You lead by 39.0 · Jacobs on now · Forgetter's all played"; held: "Under way · 2 of
  your 9 still to play · scores hidden" and Show all. The sheet: Actual by default once counted, the kickoff in the number's place,
  points with a dot and "15.3 proj" under while live, BYE (the pair goes to the side that played; a bye projects nothing in a
  side's total), a hatch for a held game; its held subline "under way · scores hidden" with the same Show. The Show's ask for several
  games says how many and names the game whose lineup locks (show-ask.tsx). "Change your lineup" goes once the lineup is locked (a
  bye on the bench isn't a game to play). tests/sports-week-live.test.js.
- Made one way, the user's to overturn: no per-player points in the block (the shape's A, still open); "113.3 proj" without "of"
  (the check: "185.5 of 113.3" read as a fraction); "on now" apart from "to come"; a held game inside a shown week is a hatch, its
  Show under the state line.
- Not possible from the data: a projection frozen at kickoff. Sleeper's weekly read is the latest (kept six hours), and once a week
  ends the read moves to the next week, so a played week has no tick. Freezing needs a kept copy per week at its first kickoff (a
  table and the hourly job): BACKLOG 590's part 8 note.
- Left: BACKLOG 590's part 8 note. Rests on: the three check docs; the story https://claude.ai/artifact/RjLNbYtcZgDMaAXcfdPM5V.

## 2026-12-20 · Lane 6 (sports), part 9: each starter's points on the page, clinched said, a week's Show names the week
- Decided by: the main session's two calls (2026-12-20, relayed to the lane) and one check (Impeccable 30/40, PFD 77/100, a cold
  read with 21 misses: l6-p9-critique.md, -pfd-eval.md, -cold-read.md) and one batch. The type pass still waits on the merge.
- The main session's calls: (1) a week's Show covers that week's games that kick off after the tap ("show me this week"); a single
  game's Show covers only that game. Built as game-view.ts weekBegunOf `later` (the week's games still to kick off), remembered
  with the Show (sports_shown, never locked in ahead: the lock-in goes with a begun game), so guard.ts shownBegun counts them as
  they begin; the button "Show Wk 10", the ask "Show all of Wk 10?" / "Games still to come included, each as it plays". (2) The
  page's paired table carries each starter's points once his game has started (a red dot while on), his projection before kickoff
  ("15.3 proj", upright and light), "Bye" for a bye: the standard fantasy matchup view; the sheet keeps the stat lines.
- Made one way, the user's to overturn: "You've clinched it" when the other side has all played and your lead is more than 10
  points a man of yours still to play (a bad game's worst); "you need 12.5 more" / "Forgetter needs 8.1 more" when one side's
  done; a pair's lower number muted on the page; one bar colour a side on the sheet (white yours, grey-violet theirs, no opacity by
  who won); under way, the sheet's top line is who's on now (a tap scrolls to his pair) with the lineup's door beside it while a
  game of yours is still open; a game of yours begun but held is "Broncos D/ST hidden", never "on now".
- Starters kept secret (hideStartersUntilLock): each of theirs shows at his own kickoff (week-view.ts lockedMatchup `hidden`, a
  count; weekLive names none of theirs before kickoff, `theirsHidden`), the rest hatched and said; no projected total from the few
  shown, no bench on the sheet (it would hold the starters still to come).
- A week's projections are kept as it kicked off (projections.ts sleeperWeek's kept copy, sports_cache with no expiry, from the
  first read after its first kickoff). A played week's tick still needs projections per week in the view.
- The redesign world's football games sit at real kickoff slots (league-story-world.js pre/post/todayPre; a live game keeps its
  minutes). scripts/dev-test/sports-week-moment.js: a taped run's week at a moment, seats' week shown.
- Left: BACKLOG 590's part 9 note. Rests on: the three check docs; the story https://claude.ai/artifact/9aXvDGwVuen8Miq4PYghG7.

## 2026-12-20 · Lane 6 (sports), part 10: grey means one thing, a projection never a score, the held row's eye-slash, one lineup rule
- Decided by: part 9's leftovers, the main session's note on part 9's secret frame, one check (Impeccable 31/40, PFD 80/100, a cold
  read with 20 misses: l6-p10-critique.md, -pfd-eval.md, -cold-read.md) and one batch. The type pass still waits on the merge.
- Grey (muted) is one thing on the week's page and sheet: a pair's lower number once both men's games are over (final or bye).
  While either is on or to come, the higher is bold and the lower regular, in full ink (page and sheet one rule).
- A projection is upright plain figures and the word "proj" (heads, the page's table, the sheet's Projected lens, the bench); the
  italic score face (type-num, type-score) is for points scored. A man to come: his projection on the page, his kickoff with the
  projection under it on the sheet.
- A held score in a week that counts: the shield's eye-slash in his points slot (page and sheet), the line names him, and the
  Show names whose score it shows ("Show Broncos D/ST"; two or more, "Show N hidden"). The secret line drops "X has N to come"
  while the lock line says it.
- The page's table puts the jersey number under the surname in plain figures (names were cut for it; "#17 20.3" read as two
  scores). The sheet's bench a step smaller (13 px) than its starters.
- One rule for "Change your lineup", page and sheet: game-week.tsx `lineupChangeable` (not locked, and a player of yours whose
  game is still to come). Verified on the tape: Fan's lineup wasn't marked locked but every game of his had kicked off (his page
  offered a dead door; the sheet was right).
- The season table's projected total skips a holding with no game that week (game-view.ts projectedOf), as the head does.
- Your team's stat line names its week ("Wk 9: 4 SACK"): a week under way mixes this week's lines with last week's (checked: a
  held viewer's lines stop at their mark, no spoiler).
- The race chart's row swatch is retired for both lanes (the main session asked one fix: beside a total it read as a minus
  sign, "— 21"; an end dot had read as an arrow before): the row's face carries the link, as each line ends in its face, and a
  lit row rings its face in the couch colour (slate.tsx Standings; RaceSwatch kept exported, unused). Lane 3 and the merge follow.
- Left: BACKLOG 590's part 10 note. Rests on: the three check docs; the story https://claude.ai/artifact/EEm3V1FtJybMRbDv2h68XS.

## 2026-12-20 · Lane 6 (sports), part 11: the week's other states, one deadline, your move first
- Decided by: the states the redesign world couldn't reach, shot at 390 (redesign-map-world.js --phase=before|over|tied|archived,
  kickoffs at real slots), the spec they were held to (l6-glance-spec.md), one check (Impeccable 28/40, PFD 76/100, a cold read
  with 22 misses: l6-p11-critique.md, -pfd-eval.md, -cold-read.md) and one batch. The type pass still waits on the merge.
- One deadline for picks left: the lock of your first unpicked game (answers.ts SheetMove.games.due; the Games sheet, the league
  row, the push and the page's "3 left, first locks Wed 1:00 PM" agree), never the week's first kickoff you've already picked.
- Your move first on the league's Games tab: a longer game with a move leads as "Your move", a matchup with one leads Coming up, and
  each due row carries the yellow dot the Games sheet uses.
- A held week never counts its hidden finals "to come": "Week 12 over" (or "N games to come") with "7 results hidden · Show scores"
  under it, no tally. One word for the count everywhere: "results hidden".
- No Join on a week with no game left to pick: the not-playing head says "Week 12 is over · Alex, Jordan and 2 more played".
- A finished week is named by its week ("Week 12 picks": play-name.ts `over`); the pushes take the week from the game's name (a
  sport's episode word is "Game": "Jordan won Game 12 picks"); a tie for 1st says so ("Alex and Jordan tied for 1st · Week 12 picks ·
  You were 3rd").
- A settled pick's result row is the pick and its mark; the couch's places beside it crowded the pick out and the mark says how it
  went. A finished plate is the tally; the standings under it say it's over.
- Home's read says a game is archived (the Games tab listed an archived Call it as a longer game "All set"). The couch's games to
  join come soonest first.
- casey's watcher line on Home is not built: Home is the couch's hub, shielded from sports, and casey holds scores by default; the
  week's page is where a watcher sees how it stands (after Show).
- Part 10's leftovers: no week's projection under a season's points or a record (Your team, the season table: only in a one-week
  game), no next column for the week being played ("SET" for everyone said nothing), "On now" yours first with theirs a count.
- Projected stats stay fractional ("1.5 pass TD"): a projection is an average, as the fantasy apps show it.
- Left: BACKLOG 590's part 11 note. Rests on: the three check docs; the story https://claude.ai/artifact/4AGHtAPNSLAxso91bKZrB3.

## 2026-12-20 · Lane 6 (sports), part 12: categories and roto on the page, the main session's two calls
- Decided by: the main session's two calls (notes.md, 8:25 AM), part 11's leftovers, S4 shaped at 390 (l6-p12-s4-shape.md) on the
  explorer's runtime on the real routes (sports-cats-world.js), one check (Impeccable 27/40, PFD 78/100, a cold read with 29 misses:
  l6-p12-critique.md, -pfd-eval.md, -cold-read.md) and one batch. The type pass still waits on the merge.
- A finished sports game keeps its row on Home's Games sheet, its result or "results hidden", until it's archived, the over ones last.
  "Over" is the schedule's (every game final: couch-joins.ts `played`), never the viewer's results, so a held week stays too.
- Archiving hides a game from lists, never from your record: the results read keeps archived games, flagged, and "Your picks this
  season" counts them.
- A week's picks move is "Pick 3 more" / "Make your 7 picks" on every row (game-glance.ts moveWords).
- A held result in the bell has its own icon (an eye shut) and says "hidden"; a matchup's held lines fold into one ("4 results hidden").
- A categories game shows its categories, never points: head to head's card is the categories of your latest week (a strip, a white
  rule over yours, a grey over theirs, a tie none; Every category as two-sided bars, the taker's longer, "lower wins" said); the plate
  over it says the result ("Beat Cy · 8 of 9 categories"). Roto's card is your place in each category (not its roto points: a "1" read
  as first) under who leads, then everyone's table, values with the points each earned. Your team has no Points column; roto has no
  season grid (it has no weeks).
- Values as a box score says them: a share ".456", another rate "2.31" / "0.85", a count whole, a middle to a tenth.
- A held Pick'em's list is "Who's in", you first; "Standings" only once places can show.
- The 1st-half question's "Settling" on the redesign world is the fixture's (no play log), left: BACKLOG 590's part 12 note.
- Left: BACKLOG 590's part 12 note. Rests on: the three check docs; the story https://claude.ai/artifact/6f48kzEehsn1THYrQTEfRx.

## 2026-12-20 · Lane 6 (sports), part 13: a categories game at a glance
- Decided by: part 12's leftovers, S4's glances shaped at 390 (l6-p13-s4-glance-shape.md) on the explorer's runtime on the real routes
  (sports-cats-world.js, its show now linked to its league), one check (Impeccable 28/40, PFD 79/100, a cold read with 22 misses:
  l6-p13-critique.md, -pfd-eval.md, -cold-read.md) and one batch. The type pass still waits on the merge.
- A categories game's glance speaks categories, never points: head to head "2nd · beat Cy · took 8 of 9" ("lost to Ann · took 3 of
  9", "beat the middle · took 7 of 9"); "took" so a count after "lost to" is yours; a fact keeps to 38 characters beside its chip, so
  "categories" is the page's word. The chip is the place, as every lead's (the catalog's "5 of 9" would be set big as a score). A
  watcher's: "Ann leads · 21 categories won, 15 lost". Roto: "3rd · 4 roto points behind Cy" (modules.ts unit "roto").
- The results read scores head to head by records (a categories game has no points) and carries `cats` (results.ts catsOf: your
  latest week, everyone's record); a playoff champion is the winner. Cards format 8.
- The page: the plate over the categories card says the verdict alone ("Beat Cy"), the card the count ("You took 8 of 9 against Cy");
  a categories record keeps its ties everywhere ("21–15–0"), none before anything's played; roto's head in roto points; a leader's
  head says by how much ("4 ahead of Cy"); "First game" for every sport; "the others' middle"; no empty lineup rows; a sport's
  lineup move "Set your lineup" (a show's "episode 1" and its empty count left the row, so its lock isn't cut).
- The bell's week result for a season-long sports game (S3's and S4's) is designed ("Week 4 · Beat Cy · took 8 of 9"), not built.
- Left for the user (a named choice): a held glance against its page (Ann's row "Score hidden", her page her standing through her mark).
- Left: BACKLOG 590's part 13 note. Rests on: the four round docs; the story https://claude.ai/artifact/8WnHL4fZ3QTSS5k6UtRfDS.

## 2026-12-20 · Lane 6 (sports), part 14: Squares
- Decided by: the main session's call on part 13's choice; S5 shaped at 390 (l6-p14-s5-shape.md: Intent, PFD, Impeccable shape) on the
  redesign world's --squares, one check (Impeccable 27/40, PFD 75/100, a cold read with 26 misses: l6-p14-critique.md, -pfd-eval.md,
  -cold-read.md) and one batch. The type pass still waits on the merge.
- A held Games row says your standing through your mark, as the page does; "Score hidden" only while a held game is on and nothing's
  scored through your mark.
- Squares is one card, the board: a lead that answers the state ("Take your squares", "On Sam's square · 7–3", "You won the half · 1
  point", "Sam won 3 points · none for you"), the pays as tiles (tag, the score's last digits, whose, the points; yours under the white
  rule; "Not won"), the two teams' marks with arrows, the grid (open squares the raised tappable tiles, taken ones an initial on the dark
  field, yours your initial in a white ring, a paid square green with its holder's initial, the live square filled red), who has what.
- Every digit pair in the scoreboard's order, away first (the engine's rows are the home side's; the screen says it the scoreboard's
  way). Points, never "pays" in words. While squares are open the board comes before the game's card and its Watch along.
- The board and its digits are no spoiler; a held game's tiles say only what each pay is worth, and the card says the hold once.
- The move is the engine's (action items, kind `squares`), so the Games row, the strip and the reminders carry it; a tap on a taken
  square says whose; Take, then Undo. The game's name is "Squares" everywhere.
- Left: BACKLOG 590's part 14 note. Rests on: the four round docs; the story https://claude.ai/artifact/Ba7y8oifmWvwurJoWvNfiG.

## 2026-12-20 · Lane 6 (sports), part 15: a season game's week in the bell, Squares live
- Decided by: the S4 bell and S5's pushes, glance and plate shaped at 390 (l6-p15-week-push-shape.md: Intent, PFD, Impeccable shape) on
  sports-cats-world.js and the redesign world's --squares; one check (Impeccable 28/40, PFD 80/100, a cold read with 34 misses:
  l6-p15-critique.md, -pfd-eval.md, -cold-read.md) and one batch. The type pass still waits on the merge.
- A season-long sports game by place (S3, S4) tells its latest week from the hourly job, once its last game is final, once a seat: the
  verdict said as done with the week first ("Week 4 · You beat Cy"; the middle "Top half"/"Bottom half"; roto "Week 4 · You're 3rd"),
  the body the game's name, the number pair and the place ("Couch Cup · you took 8 of 9 categories · you're 2nd"; by points "112.4 to
  98.2"). Held: "Week 4's result is ready", turned into the result once the week's games are shown. A bye or a week not scored says nothing.
- Squares' pushes: the final to everyone playing, held as every final ("Bills at Chiefs · You won 3 points" over "Squares · the 3rd quarter
  and the final"; held "Bills at Chiefs is over"); a pay while the game's on only to its winner who sees the score ("Bills at Chiefs ·
  Your square won the half"), since a push to the winner alone says they won. Within the hour (the job is hourly).
- Sports results in the bell wear the flag, never a trophy (the week's and Squares' keys join sportsdone's).
- A glance row says the live square in the page's words ("On your square · 7–3", away first; held, never); beside a matchup's picks only
  your own square ("· on your square"); a Squares game is never counted as a pick. Once squares lock, a square nobody holds is
  "nobody's square" ("open" is a square you can take).
- Squares' plate: "Take squares · the score's last digits win", who's playing as one small row of faces (no YOU block: no opponent);
  "Locks at kickoff, Wed 1:00 PM"; a finished game's board first with "Final · Bills 27, Chiefs 24" under its lead.
- Results carry `h2h` (a season game's latest week by points) and a squares board (digits, holders, pays settled); cards format 10.
- Left: BACKLOG 590's part 15 note. Rests on: the four round docs; the story https://claude.ai/artifact/WSVMHJdPNDjKg9nTfwv72s.

## 2026-12-20 · Lane 6 (sports), part 16: S3's week push witnessed, the championship named
- Decided by: the taped season's Week 17 (sports-push-check.js --run=nfl-couch-own, sports-types-shots.js --views=bell for Tinkerer
  and Forgetter, held and shown) against the page one tap down; the words through Impeccable clarify. No story: one bell line changed.
- A season game's week in the playoffs says its round as the page does: the championship is the title ("Week 17 · You won the
  championship" over "Fantasy football · beat Forgetter · 156.6 to 116.3"; "You lost the championship" over "lost to Tinkerer"),
  an earlier round "playoffs round 1" in the body, and never the place (a seed beside a playoff result read as the result). Results'
  `h2h.final`; cards format 11.
- The main session's rule 2 (sports lineups lock at kickoff for everyone; own pace and the shield only hide results) is mapped, not
  built: an engine change (the viewer copy keeps a sports week's locks), first in the next part. BACKLOG 590's part 16 note.
- Left: BACKLOG 590's part 16 note (rule 2, the type pass, a mid-game Squares pay for a player hiding scores, a seat behind told its
  week, the leftovers, S6 to S9).

## 2026-12-20 · Lane 6 (sports), part 17: the type pass

- Decided by: DESIGN.md's Typography roles (lane 1's type-intent, -pfd and -shape, merged into `redesign-sports` at c717da6b) applied
  rank by rank; Impeccable typeset over real renders at 390 (redesign-map-world.js --season --squares as alex; the taped NFL season at
  Week 17 as Tinkerer and Fan), the detector clean on src/new/sports (a floor: it can't read Tailwind sizes). The main session's order
  for this session overrode the seed's: the type pass first, rule 2 after the main session's named-styles step. The story:
  https://claude.ai/artifact/6MAeinJoMtvqAWv9JPSxtk (five pairs from this session's renders, the same world and moment either side;
  1746edea's type-before frames are an older state of both worlds, so they aren't paired).
- **A game's name in a list is the card title** (`type-head`) everywhere: LaunchRow (show/whats-on.tsx: the league's Games tab, the
  show Games tab's rows too), the matchup's head (your-games.tsx MatchupHead), search's hits. **A game named by its kind under a
  matchup's head is a row** (16/600, LaunchRow `kind`; Results' rows the same) so "Eagles at Jets" leads "Who wins" under it.
- **Group labels one setting** (`type-label`): SportsLabel in ink (a page's group: Your move, Your games here, Results, With the
  couch), GroupLabel muted (a group inside it: Live now, Coming up, Longer games); day heads, stats groups, Watch from's, the live
  view's, the lineup sheet's and the season grid's labels; the race chart's caption; its axis says "Wk 5", not caps.
- **Read, not announced:** a question (Call it cards and page), a team door ("Cowboys players"), a player's name (the matchup sheet
  and the paired table: "J. Allen"; a long surname wraps, never cut: "C. McCaffrey"), a seat's name over its score in the sheet, the
  week plate's line (its score never breaks at the dash: a word joiner), the play log's play types and downs (its drive head keeps
  the team's code), "Post a side bet". **The season's panel title** is a card title, never a section head inside a panel.
- **Buttons in sentence case:** Take back (hero, asks), the watch along's Answer chip, the yellow plates (Make your call, Pick the
  likely winners, Tap at its first pitch, Watch from kickoff, Play this week's games) at 17/700. **Watch along keeps its caps** on
  every page (PlayPlate `caps`), as the matchup sets it (DESIGN.md: a feature's control, as the tabs).
- **Headlines italic** (one caps style): "You won it", a rivalry's, a fan call's and a season call's result, a lap's "Eagles won", a
  results week's head on the ground.
- Kept: team names on their field and on the chance bars, page and sheet titles, section heads on the ground (More picks, Your team,
  Week 12, Standings), tabs, tags (FINAL, CHAMP, Hidden, YOUR PICK), answers on a field (YES, NO), the score bug, the live strip.
- Found and fixed: race-chart.tsx drew the floor's number (lane 2's `floor`, a bank game) under its line, in the steps' row, where
  it met the first step's label on a long season (x(1) about 19 px at 17 steps, the label centred there); it now sits over its line
  as the top's number does. Reasoned from the chart's geometry, not seen on a bank game's render (no bank season in this lane's
  worlds): the main session's merge back should look at one.
- Noticed, left: lineup-sheet.tsx 186 calls Date.now in render (eslint react-hooks/purity, the same at HEAD); the redesign world's
  Season league (no draft yet) says "Week 12: waiting on Alex's lineup." once per seat in one run-on line under its table.

## 2026-12-20 · Lane 6 (sports), part 18: rule 2, a seat behind told its week, Squares paying while it's on

- Decided by: the user's rule 2 (2026-12-20 10:40 AM, the main session's recommendation: a sports lineup locks at each player's
  kickoff for everyone, whether or not they've watched; own pace and the shield only hide results; shows keep their own-pace
  lineups), built as part 16's map said; unit cases first (tests/sports-hook.test.js "rule 2"); the screens it reaches at 390 on the
  taped NFL season (sports-types-shots.js --run=nfl-couch-own, Fan and Tinkerer at Week 17's end) against part 17's frames of the same
  moment; the pushes through sports-push-check.js on the taped season and on redesign-map-world.js --squares --quarter=2.
- **The engine's switch is GhostLogic.kicksOff** (a game scored by a sport's stats). A seat behind's copy keeps its week's locks
  (rewindTo: kickoffs, the day's or week's lock, a hand lock), no late window opens (lateWindow null, lateCopy never reopens), each
  set keeps its time (applyAs keeps `lineupsAt`). The per-player honour window (`honourShut`, `LineupMove.honour`, the dock's "locks
  2 days after his game") is gone; `pace.hours` still says when a week counts as watched. Pick'em and other sports games of picks are
  left as they were (the rule names lineups): BACKLOG 590's part 18 note asks the main session.
- **Nobody still plays a sports week** (game-view.ts toPlayOf): no "Not final: Fan can still change theirs", no waiting square, and the
  record on the page is the hub's. Fan's page at Week 17's end (behind, every game kicked off) lost "Change your lineup".
- **A seat behind is told its week** (tellWeek): held, its bell turned into the result once its season mark passes the week (`spoils`),
  never by showing a game. Fan and Drive-by now get "Fantasy football's result is ready", the bell "Tinkerer won · you were 4th".
- **Squares pay while the game is on**: the stats stamp gave Squares only finals' scores, so no quarter paid before the final for
  anyone; a game being played now carries its live score and the periods it has finished (score.ts). A player hiding scores who
  showed the game reads it live (season-games.ts shownSquares): the page's Q1 tile "7–3 +1 You", the push "Your square won the 1st
  quarter"; hidden, nothing.
- How it plays names the sport's periods ("the end of the first quarter"): the stamp carries their word (`statPeriodWords`).
- Left alone: the 2nd quarter's end reads "the end of the second quarter" in How it plays where the tiles say Half; the hero's empty
  "AT" logo over the art in the redesign world (its pictures weren't loaded); a show's own-pace matchup waiting on a late move still
  counts on the hub (hub-standing.ts has no seats' marks), the page's record without it.

## 2026-12-20 · Lane 6 (sports), part 19: rule 2 for a sport's picks, the mid-week lineup gate, Home's Squares

- Decided by: the main session (2026-12-20, ~2:30 PM, notes.md): rule 2 covers sports games of picks; a pick missed at the lock is no
  pick. Unit cases first (tests/sports-hook.test.js "rule 2 for picks", "never waits on a reveal"); frames at 390 on the redesign
  world (`--late`: jordan in Eagles at Jets' Call it with no pick, joined by its code before kickoff), the taped NFL season at
  `ep9-day` (Fan and Tinkerer, Monday night still to come) and sports-cats-world.js (Ann, head to head); the story
  https://claude.ai/artifact/Wix36YwZCFW5MrEwmt9au1.
- **The engine's switch widens**: `GhostLogic.kicksOff` is a stats lineup, Squares, or a game whose questions a sport's games settle
  (`AnswerLogic.onSports`). `AnswerLogic.ownWeek` is false for it, so a seat behind's pick closes on the game's clock (`closed`,
  `lateEpisode`); answers.ts doesn't hold it as catching up ("Catch up first") or say "until you start watching". Proved on the
  route: Jordan's pick 40 minutes after kickoff read `open` on the old code, `closed` now.
- **A missed pick says so** (impeccable clarify): "No pick" once its game has begun, "No pick · Eagles won by 7" once shown, held
  "No pick · game score hidden"; a matchup's folded row doesn't count it, and beside your squares it leads ("No pick · 22 squares").
  It replaced "Live now" on the Games tab (an open door it wasn't) and a row Home dropped.
- **A sport's lineup never waits on a reveal** (found by the mid-week shot): every seat's Week 9 sheet said "Reveal Episode 9 first ·
  Who went home decides who you can start", a show's gate, so nobody could move the Monday night player. game-view.ts `revealFirst`
  is never set for a `kicksOff` game. Cards format 13.
- **Home's Squares joins its matchup's row before a pay** ("Eagles at Jets · 5 picks · 22 squares"; it said "5 picks" while holding
  22) and on someone else's square says your count; held, "game score hidden" stays last.
- **A held head-to-head row names its week** ("2nd through Week 3"; the Games sheet's fact "Through Week 3"), never that week's result
  under a later hidden week (part 15's PFD finding 3). The week is the read's own (`cats.week`, `h2h.episode`), "Week" as the pushes
  say it (game-pushes.ts weekName).
- How it plays says "halftime" for the middle period's end (the tiles' Half). Game settings for a sport: "How moves lock · At kickoff"
  over when results show, no late-move choice; Start a game's pace lines "every move locks at kickoff".
- Noticed, left: the lineup sheet's head "PTS THIS SEASON" over projected numbers ("proj"); Game settings' lock row "WK 9'S LINEUPS ·
  Locked at kickoff" said twice, "Wk" a code (and the change list's "Wk 9's lineups locked"); race-chart's floor number not rendered
  (no bank season on this machine: the E3 `bank` base was never run here).

## 2026-12-20 · Lane 6 (sports), part 20: S6's best ball, what counted

- Decided in the session (impeccable shape for the table, clarify for the bell's words); frames at 390 on the explorer's world
  (sports-cats-world.js `--games=bb`, Ann and Bo); the story https://claude.ai/artifact/K1XQ9GVjjDcxwdA2rDHu4Z.
- **A sport's whole team reads the engine's count**: best ball (count.best) and a draft where everyone counts had their weeks read as a
  lineup nobody set, so every point sat "On bench" and the season grid was zeros. week-view.ts `statWeeksOf` takes `episodeScore`'s
  lines: `started` who counted, `bench` who just missed. Unit case in gameplay-explorer-sports.test.js. Cards format 14.
- **Best ball's Your team**: the heads Counted | Missed (no bench in best ball), a green tick on the face of whoever counted in the latest
  week (its label "Counted in Wk 4"), "counted 3 of 4" beside the position (the data lover's counted rate), a blank Missed for one who
  always counted, and Missed never lit (nobody chose it). GameView `best` (ActiveRosterLogic.bestOf) says it's best ball.
- **The week in the bell for a points game with no matchup**: "Week 4 · You're 2nd" over "Best Ball · your best 9 scored 175.7 · 126.9
  points behind Ann" (a whole team: "your team scored"); held: "Week 4's result is ready · Best Ball · your result is hidden". The sports
  result's `week` (results.ts), read by tellWeek.
- Noticed, left (BACKLOG 590's part 20 note): Home's "All set for Wk 5" for a game with no move (a cross-lane call); the Games row's
  line cut behind Show all; the bench's "contestant"; a stale card's "Reveal Wk 4".

## 2026-12-20 · Lane 6 (sports), part 30: holding off holds nothing

The main session relayed the user's decision ("yes, show finished games too when holding is off"), built first as its own slice;
impeccable clarify over the switch's words.

- **Holding off holds nothing:** a final you haven't seen shows like any other (the "Final · not seen" hold, BACKLOG 306's answer
  1, only ever reached people who show scores: with holding on the shield already holds every unshown game). One rule, pure and
  tested (hide.ts gameScoreFor): Home's Scores, a team's record on Home's league card, the watch along's ask, the results rows and
  a player's season all read it. The bell already followed the switch (guard.ts immediateOn); its case is in tests now.
- **Only the hold changes:** a game you're watching as if live, or behind on your own clock in, still waits for your moment.
- **One concept, one word:** Sports scores reads "After you've watched" / "Straight away" like Episode results above it ("Live"
  named half the outcome); the ask says the outcome before the tap: "Live games and finished ones you haven't seen, on every phone
  of yours". A season's own choice: "Straight away · Live and finished games, as soon as they're known".
- **A game's end carries what your plays did:** the watch along's recap holds Your calls under your games (folded "4 of 6 right"),
  and the Calls row's door opens it there as it does mid-game. A tie at the top is said once ("Tied 1st · Tied with Alex").
- **A chip's words stay whole** (impeccable critique): the row's kicker says they're calls, so a side to win is its team ("BUF"); a
  team's or a line's chip never shrinks, a person's gives way, the rest scroll behind the fade.
- **An Under's bar is the room it has left,** emptying as the total climbs; an Over's fills toward the line.
- **Squares' door is its board** (the catalog's expander, the grid with the period's winner), never a table of everyone at 0.
- The story: https://claude.ai/artifact/GhXaG1ap194cCKr6xbNhVX

## 2026-12-20 · Lane 6 (sports), part 29: Game settings for one game, the chips' numbers, Call it's and the week's doors

Impeccable clarify over Game settings; the doors shaped from the catalog's expander sizes (live-line's "progress toward the line",
the slate's "the week's slate, results as they land"); the story https://claude.ai/artifact/DHPTc6somn7LwoqP4ZYhAh.

- **Game settings titles a sport's game as its page does:** kicked by what it's on, named by its kind; one game is "One game", never
  its number in the team's season. Back says the page's title, so the pushed page's own title fits.
- **Who shares the rules, grouped by the matchup** (the main session's call: organize by the game), never a run of built names.
- **Surname and number stay together on a chip:** the chips share the row before it scrolls; the surname gives way first.
- **A row's door opens that row's own card:** the Calls door opens Your calls (each call's standing, a total's bar); the Pick'em door
  opens the week a game a line. Never a table whose places mean nothing (everyone at 0 while results are hidden).
- **Points, never pts** on a matchup's picks.

## 2026-12-20 · Lane 6 (sports), part 28: the number format, a maker's name, a draft's name, settings and rule 2

Impeccable polish over the number format, clarify over the names and Game settings; the story
https://claude.ai/artifact/Hs5bBunegVB5CBvCzSaPCL.

- **One number format groups thousands everywhere** (the main session's call): "1,113.8 points" beside the race's "1,114"; rounding
  and the true minus unchanged. The race keeps whole numbers as chart labels.
- **A second of a kind is its maker's** (the main session's call over "A draft 2", which read as a sequel): "Riley's draft"; a
  number only for the same maker's second ("Riley's draft 2") or a maker nobody knows. The chip says whose ("RILEY'S DRAFT").
- **A draft is its kind in every list and the bell** ("A draft", "Riley's draft"), never "Build a team": the page titles it so,
  and two drafts on one game must read as two.
- **Say it once:** answers listed as they're made aren't counted again under them.
- **Rule 2 in Game settings:** a sport's game is never "open to whoever hasn't watched", and once it's kicked off there's no
  opening it again; a game with no lineup has no lineup rows.
- **Parked** (the main session, 8:50 PM: the big 4 first): the bracket's partial settling (branch `park-tours`) and a tour's
  season start.

## 2026-12-20 · Lane 6 (sports), part 27: part 26's left words and its unshot frames

Clarify over the frames, then one critique over the batch (a design review and the detector, run apart); the story
https://claude.ai/artifact/1xZFdJG7A65c1PkeTfPwXv.

- **An event is said by its name in its rules** ("US Open · Pick every round"), never its number in the season, as part 25's grid and
  race say it; a team's game keeps its number there (its name is a matchup, too long for a rule).
- **A key is never words:** a draw the rules' words don't carry is "the draw" (the question above it names the draw).
- **One part is "the", not "each":** a game of one tournament asks before the tournament and changes until it starts.
- **Say the count once:** a question that already says "Pick three" isn't told "Name three"; the picker's "0 of 3 named" sits once,
  at its end beside the save.
- **A tag under a head that says it is noise:** under "Projected" no row says "proj"; the tag stays where the head is mixed ("Points").
- **A nudge stands in for its turn's line:** one "Your turn in the draft" a pick, gone once it's made.
- **Words that fit shows and sports alike:** "everyone keeps their own team", never "players own their castaways".

## 2026-12-20 · Lane 6 (sports), part 26: the noticed words of parts 19 to 25

Clarify over the before frames, then one critique over the batch (a design review and the detector, run apart); the story
https://claude.ai/artifact/E2RwcrdJivBBpP65QwP7tB.

- **A game says its name once, the same way everywhere:** the bar that stays says the title card's kicker and title; on a matchup's
  own screens a game is its kind ("A draft", "Pick a few"), the matchup said once above it; an event's ask names the event once.
- **A second of a kind is numbered by its kind** ("A draft 2 · Eagles at Jets, Week 12"), never after its week (the main session:
  "name it by its kind"). The critique read "A DRAFT 2" as a sequel and offered the maker's name ("Jordan's draft"): left as a
  named choice for the main session, since a number works for every kind and a name only where a maker's known.
- **Hidden is said once a screen:** the Games sheet's section head carries it for its rows; the plate under your picks names who's
  in it with you and leaves "hidden" to the score's card.
- **No place before anything counts** on the watch along's chips too ("–"), as on the page (part 22).
- **A label is a label:** the held kicker "Table hidden", not a sentence in the label caps.
- **A sport's week is its whole word in settings** ("Week 9's lineups"); a show keeps its "Ep" (the shows' own call).
- **The shared number format** ("1113.8" beside the race's "1,114") is the shows' too: left for the main session.

## 2026-12-20 · Lane 6 (sports), part 25: S9 a golf season by place

Shaped in the session (Intent, PFD and impeccable shape over the before frames; no one to interview in the loop), one critique and its
batch; the story https://claude.ai/artifact/XjDPCSxF351PqG597UTQh3.

- **The page answers where you stand in the season and whether your six are set for the next tournament:** the plate names the next
  tournament ("Harbor Point · Starts Tue") over your place and the gap; "Change your lineup" stays quiet while a lineup carries (no
  yellow: nothing's due).
- **A tour's episode is its tournament, by name** (Intent: a golf fan says "the Memorial", never "game 4"): the plate's chip, the grid's
  columns, the race's steps, the line under a golfer, the bell and the reveal's ask; the show's word "Tournament" where a number is all
  there is. A team's season keeps "Wk 3" on its race (its game names would crowd the axis).
- **The race is tournament by tournament**, yours the white line over the field faded behind it (the user's ask, 2026-12-20), each line
  ending in its face and total; the whole season at the end.
- **Why a golfer scored leads with the place** (PFD: the number that decided most comes first): "3rd · 18 BIR · 49 PAR", "Won"; a place
  is said as a place, never "3 POS". The critique cut the full tournament name before the line (it took a line of its own) for its tag,
  kept a number with its stat, and found How it plays never said the place scores: it does now, with the table.
- **No watch along for golf:** no live view of a tournament's holes yet, so its chip, row and door stay a gap for the plan, as tennis's.

## 2026-12-20 · Lane 6 (sports), part 24: S8 a tennis bracket

Shaped in the session (Intent, PFD and impeccable shape over the before frames; the brief's assumptions marked, no one to interview in
the loop), one critique and its batch; the story https://claude.ai/artifact/5pHnBvcprHgKdyyCr7ZuNS.

- **Your winner first, then how you've done** (the catalog's grandma line: "is your winner still in"): the glance is "Zverev alive · 41
  of 56 right", "Zverev out · ...", "Zverev won it · ..."; held, "Your champion: Zverev · results hidden" (your own pick spoils nothing).
- **The page says it once:** the plate under You is the tally ("80 of 118 right"; held "4 playing · results hidden"; over, the place),
  the card names your champion. The critique cut a row of round chips for the champion's path: it read as the round switcher below it,
  twice; the path is said in words ("Still in · into the round of 16", "Out in the round of 64 to Khachanov").
- **Every round through one switcher, not a tree:** ESPN lists a draw by time, not by its positions, so later pairings aren't known until
  played. Each round shows its listed matches (the winner bold, your pick underlined as yours, struck once out) and your picks not in
  a listed match; it opens on the round on.
- **Show the score is the held page's one yellow** (there's no other move on a locked bracket); it asks first, as every sports Show does.
- **Points say "so far"** while the event runs, since the standings count a bracket at its final.
- **Named by its kind and event:** "Bracket · US Open", titled "Bracket", the question and its worth under it ("double each round after").
- **The watch along has nothing for a bracket** because tennis has no live view of an event's matches; that stays a gap for the plan.

## 2026-12-20 · Lane 6 (sports), part 23: S7 Pick a few on the watch along, the Games sheet, the bell; one yellow; numbers

- **A player is surname and number on the page too** (the main session, 5:40 PM: athlete-last-name-number): the draft's and Pick a few's
  faces say "Kelce" over "#87" (the lineup slot's pattern: a number beside points read as a score).
- **One sports reveal, one yellow** (BACKLOG 216; the One Move Rule): while the shield holds a sport's one-game game, its card's Show the
  score is the reveal, so the page draws no "Reveal Bills at Chiefs" plate beside it; held only at your own pace, that reveal stays,
  quiet once the game's begun (the card's Watch along is the yellow).
- **Pick a few on the watch along is a chip a pick**, the leaders' chips' anatomy (personAnswer): face, surname and number, the stat at
  your moment and its rank ("88 yds · 1st"), ticked or faded once settled. At your moment behind live too: the lines are your
  moment's, never the live table (the prompt's "no numbers behind live" was for the server's live points; these aren't). The kicker says
  how they stand ("Kelce leads", "2 of yours lead", "Best: Wilson, 2nd", "Your 3 picks · nothing yet", "2 of 3 right"); the chip's word
  is "Pick a few" whole ("PICK" read as the Pick'em's).
- **The door's card lists your picks** under the question and its worth, a line each, "+3" or a dash once settled.
- **Each pick counts** in a matchup's Games row ("Eagles at Jets · 8 picks", "2 of 4 right"); its own row "Your picks: Kelce, Cook,
  Shakir", "3 picks · game score hidden", "1 of 3 right · Kelce".
- **The bell tells it as a result**, as a week's: "You and Alex tied for 1st · Pick a few on Bills at Chiefs · 1 of 3 right"; held
  "Results ready: Pick a few on Bills at Chiefs · Your result is hidden".
- Impeccable critique (one check, one batch: the chip's word, the kicker at nothing yet); Intent and PFD as part 21's anatomy (the row
  says your plays and how they stand at your moment; the face first, the number second). The story
  https://claude.ai/artifact/RhLFVbywsTyP4qq3gz1toG.

## 2026-12-20 · Lane 6 (sports), part 22: a draft its kickoff closes; S7 Pick a few on the page

- **Rule 2 for a draft** (the main session's call, 4:45 PM): a sport's game whose every move closes at its start takes no pick after its
  game kicks off, whatever the pace; an unfilled slot stays empty; the page says "You drafted 1 of 3 by kickoff" once, under the card.
- **"points", never "pts"** in the shared total words (game-sheets.tsx totalWords, whats-on.tsx) and the week card's fallback.
- **Pick a few's title is its kind** (Intent: the question is how you play, a sentence; DESIGN.md: never a sentence in caps): "Pick a
  few", the question once under it with what each is worth ("3 points for each one right"); a one-answer question keeps titling its game.
- **Your picks are the card** (fresh picks at C: the faces you picked and what they got): three named faces under You; once shown, each
  "+3" in the good colour or a faded dash. No place until something counts as far as you've seen ("3 playing").
- Frames at 390 on the redesign world (`--few`); the story https://claude.ai/artifact/GAma7fXqbFFu4rT8NNRgdP. The watch along's views for
  Pick a few, its Games row and its bell line are part 23's.

## 2026-12-20 · Lane 6 (sports), part 21: S6's game-night draft on the watch along

- Decided in the session (Intent, PFD, impeccable shape for the row and door; clarify for the words); frames at 390 on the redesign
  world (`--night`; alex, riley, sam); the story https://claude.ai/artifact/ToQw2Qb4QSbT7gYHgL4tPe.
- **A team game's row on its matchup is your players on this game**: a chip each (face, surname and number, points so far; best ball's
  that count ticked "counts"), the answer chips' anatomy. Held behind live: faces with position and side ("RB · NYJ"), no points.
- **Behind live, nothing of the live table**: the chips' kicker says "The table waits for your moment" (it read the live table's lead).
- **The door reads the matchup's games, as the chips do**, opens the game's card, and lists Yours on this game (stat line, points);
  the folded line says "3 of yours on it · 4 points", never "3 playing".
- **The draft on the page**: your picks as named faces under You ("Your 1st pick: Milton" when the plate shows the state); Watch along a
  quiet row before kickoff on the game's card (the matchup screen's), so the move's plate is the one yellow; a dash for a player with
  nothing counted and no projection; no Week by week on a one-game game; How it plays "One game · Draft 3".
- **The sports reveal** is the shield's Show the score (BACKLOG 216), shot as such.
- **The bell drops a draft turn once its pick is made** (`dturn:<league>:<pick>`).
- Noticed, left (BACKLOG 590's part 21 note): a draft taking picks after kickoff (rule 2's gap: the main session's call), "pts", the
  " 2" in a second game's name, the nudge's line, the board after the draft.

## 2026-12-20 · Lane 1, part 5: the game page's lifecycle cards

From [l1-views-shape.md](l1-views-shape.md) §7, its open choices settled in [l1-lifecycle-shape.md](l1-lifecycle-shape.md); decided in
the session loop, the user's to overturn on the renders:

1. **The lifecycle card takes the lead's place** (the plan's precedence): before the start, at the end and archived the card replaces
   the plate's line, so nothing is said twice; the finale keeps the plate's line and its card adds what it hangs on.
2. **Before the start:** "Starts Episode 6" with its time, who's in as faces (you first), how it plays in Start a game's three
   pictures (explain.js `beatsOf`, carried on the read as `how`). **No yellow button where the first tab draws the move in place** (one
   yellow a screen). Standings is **Who's in** for every kind. **The user's question (2:13 AM and later, relayed): the card's type
   "feels a bit incohesive", and "What are we calling this circled section, what is its purpose?"**: part 6's Intent step justifies
   each part or cuts it (the main session's recommendation: fold it into the plate, "Starts with Ep 6 · Wed 8:00 PM" with the faces
   as one small row, the pictures to Rules).
3. **The finale card says what it hangs on, never a guess at who wins:** your people still in as faces, a pool's finale pick, a
   watcher's cast still in. No finale scenarios reach the page (BACKLOG 576 (i)), so the door "Every way it can end" waits for them.
4. **The end card** is a sideways track of three cards (who won and your finish over the podium, the season on the line, the season's
   bests), the next peeking, dots under. **Final takes Standings in** once it's over (how they won, the final standings, your season
   picks): no tab repeats another. A game of one keeps today's Final.
5. **Archived:** the same card read-only ("Ended Episode 13"), no Play again, the gear and Leave gone. **A watcher on an ended or
   archived game** gets the look-in, never Join; the archived page is read for a watcher too (couchOthers' `only`: the main session's
   catch, it said "This game isn't one of yours here").
6. **No live start at the finale where it can't matter** (the main session's catch): on the page, a game ranked over the season (co-op
   aside) offers no "Start at Ep 13"; catching up from Ep 1, if it's offered, is the one yellow; else "It's down to the finale: too
   late to join this one". The other join doors (Tonight's Join row, the Games sheet, the invite page) need the season's last episode
   on JoinGame: BACKLOG 576.
7. **A glance row's fact fits one line at 390:** the gap first, then the tie ("1 point behind Jordan · tied with Riley"; two or more
   named while it keeps to 40 letters, else "tied with 2 others"); the finale row "Finale next · 1 point behind Jordan"; the Games
   row's move "Your pick · locks Wed 8:00 PM" (the main session's read: both rows ran past 390).
8. **Each of a show's games on its own colour** (fold.tsx markGames, up to six), Tonight's opened ended card draws the season's line
   and bests, Outlast's last episode as faces (the winner first, who went home greyed, whose team as faces or "nobody's"), Outlast's
   standings mark yours white and a tie as the place, and the end lines say "points".
9. **The type system goes to part 6, app-wide** (the user, 2:25 AM, relayed: "Yes double back in everything then send me the before
   and after and keep going"). Its lane-1-scoped analysis is in [l1-type-intent.md](l1-type-intent.md), [-pfd.md](l1-type-pfd.md) and
   [-shape.md](l1-type-shape.md) (caps for the page's frame and its big moments, normal width inside a card; a card title is 17 px
   bold sentence case; new `type-kicker`, `type-head`, `type-label`): part 6 widens it to every screen the branch touched.
10. **The season graph's faded lines** (the user's suggestion, 2:25 AM: "having some faded lines of other players (or something
   similar) could help the user track there strength and compare at the same time"): part 6, through the dataviz skill.

## 2026-12-20 · Lane 1, part 6: one type system across the redesign; the before-the-start card folded; the season graph

From the user's ask (2:13 and 2:25 AM, relayed: "'Starts Episode 6' has a different font and feels a bit incohesive ... double back in
everything then send me the before and after and keep going") and question ("What are we calling this circled section, what is its
purpose?"). Intent ([type-intent.md](type-intent.md)), PFD ([type-pfd.md](type-pfd.md): 55 of 100 before), Impeccable typeset
([type-shape.md](type-shape.md)) over every screen the branch touched, as one set; decided in the session loop, the user's to overturn
on the story:

1. **Two layers.** The broadcast layer names and frames (on a picture or the ground: the title over the art, a name on a picture,
   section heads, the tabs, tags, kickers, one Headline a slide or card) in the condensed caps; the reading layer says (everything
   inside a card, a sheet's list or a row) in normal width, and a sentence is never caps. Three voices a view: the caps, the reading
   width, the italic figures. Written into DESIGN.md's Typography (page title, kicker, name on a picture, section head, tab, tag,
   headline; card title, row, label, button; number). New utilities: `type-head` (a card's title, 17/700), `type-label` (a group's
   label, normal-width small caps 12/800 at 0.06em), `type-kicker` (condensed 11 px at 0.08em).
2. **One batch:** every card's title `type-head` (the lifecycle cards, the move plate's "Replace Carter" that was "REPLACE CARTER", the
   strip's "Before you watch", Tonight's and the Games tab's game names, the join panel's game, Score it's read card, a couch's season
   card, the end card's second and third cards, the waiver and draft panels); 111 group labels in 16 settings and two widths to
   `type-label`; one kicker; every button in the reading layer (Swap, Start, Cancel, Fix and Join's small buttons at 14/700 sentence
   case; the move and claim buttons at 15/700; Join's start choices and Start a game's How it plays buttons at 17/700). Kept: Watch
   along and Score it in caps (a feature's name on its control, as the tabs), Settings' and Start a game's section heads on their
   ground, the Up next plate, Score it's moment tiles (answers on a field), every tag and chip.
3. **Tonight's game names leave caps** (Intent over Impeccable: a card's title; the Games sheet names the same game in sentence case
   a tap away). It reverses part 3's approved line, so the story names it for the user.
4. **The before-the-start card** (its name: the before-the-start card, `BeforeCard`; its purpose: in the place a started game says
   where you stand, that nothing counts yet, when it starts and who's in) **folds into the plate**, as the main session recommended:
   "Starts with Ep 6" over "Wed 8:00 PM", who's in as one row of faces, the plate a door to Who's in (`BeforeLine`). The three
   pictures repeated the line under the title, so they lead the Rules sheet now ("How it plays"). The whole lineup is in the first
   view. A draft room's yellow on the card had no caller, so it went with it.
5. **The season graph is the sports lane's race graph** (src/new/sports/race-chart.tsx and src/lib/sports/race.ts, copied unchanged
   from redesign-sports d2c9e776 with its test; **canonical for both sides**: a change goes there, never a twin). The show's
   `YourSeason` draws a points game's race with it (episodes on the axis): yours the one white line (white is yours: no longer your
   colour), the field faded grey, the leader a step stronger, each line ending in its face and total (ties share one label, faces side
   by side; labels pushed apart), lines level at a point spread 3.5 px, a band from 9 people, a face lighting its line in that person's
   couch colour and again undoing it, only what the viewer has seen. **A bank game keeps its own line:** its axis starts at the bank and
   RaceChart's at 0 (a `floor` on RaceChart, in the sports lane's file, would bring it in). **Rows:** on lane 1's surfaces the graph
   and the standings aren't one view (the end card's season card above the Final tab's ladder; Tonight's opened ended card, whose rows
   open the person), so a line's face is the tap there, as on the sports season page; a standings row lighting its line and the row's
   line swatch (the main session's note) belong where the graph sits on Standings above its rows: L2's `points-race`. The pool keeps
   its picks as faces and head to head its points each episode (no running total to race: L4's run chart and L2's matchup).
6. **Final's ladder** (BACKLOG 576 (u)): "0 Ep 13" says "+0 in the finale" (or "+3 in the finale"); bars from 0 made 62 and 60 look
   the same, so once a points race is over each row says its gap in words ("2 behind") and draws no bar: the race graph above
   draws the season. (A mark on the leader's last stretch was tried first; the check's cold read took it for a slider on a scale that
   doesn't start at 0, which it was.) A race to a finish line, and Standings during the season, keep their bars (L2's `points-race`
   redraws Standings).
7. **Every join door ends live starts at the finale** (BACKLOG 576 (v)): `JoinGame.lateFrom` (couch-joins.ts: the game's last
   episode, ranked over the season, co-op aside, longer than one episode) reaches JoinStart from the join sheet (Tonight's Join row,
   the Games sheet, the invite page), as the page's own did.
8. **The check** ([type-check.md](type-check.md): Impeccable 24 to 31 of 40, PFD 55 to 71, a cold read with five major misses) and its
   batch: at the end the winner's line starts lit in their colour (a face unlights it), Final's gap in words, "+0 in the finale". Left
   with their owners: the race graph's label placement and its caption's setting (the sports lane: the file is canonical there), the
   board's dot for a due replacement (576 (j)), the waivers' words (L2), the watch along's (572). Kept and named for the user: the
   upright headline beside the italic title (Prime Time's own rule).

## 2026-12-20 · Lane 1, part 7: the leftovers in reach, the after frames, the grid and lane 1's story

Lane 1's last part (BACKLOG 576's part 7). Each leftover through impeccable clarify, then one look at 390; decided in the session loop,
the user's to overturn on the story (https://claude.ai/artifact/JUJNoyx3K1xhMgYucjnSLF):

1. **A replacement owed lights Tonight's dot** (576 (j)): the card's yellow dot reads the game's own move or a waiver claim it owes
   you (`show.moves` kind `pickup`), the strip's yellow on the card.
2. **The strip's one grammar** (573 (8)): a due move as its card says it ("Replace Carter", "Pick who stays"), and when you play more
   than one game on the show, the game first by its own name ("Couch Cup: replace Carter · Pool Party: pick who stays";
   pick-words.ts `moveWords`); a line breaks only between moves. The lineup reminder push says "Set your Ep 6 lineup" and "Pick who
   stays in Ep 6" (the glance size's "Ep 6"), not "Make your episode 6 pick".
3. **Who's set** (573 (1), where the read carries it): Tonight's opened card says "Ep 6: 3 of 4 set" with each seat's face, ticked
   once their lineup or pick is in (GameView.progress). Home's plate and All set don't carry it: the home read has no per-seat moves.
4. **A watcher's Join** (576 (h)): Join, Ask to join or Asked where the place would be on Tonight's watcher card (JoinChip, laid over
   the card's own button). **At the finale** (part 6's lateFrom, now on the chip): a game of its own teams offers no way in (too late
   to matter); a shared game says "Join", its sheet offering the catch-up; never "Join from Ep 13".
5. **A watcher keeps an ended game on Tonight** until it's archived (576 (f)): the couch's games read (`couchOthers`) takes `over`
   for Tonight's board only ("Alex won", the podium), as a player's board does.
6. **The after frames caught** (one batch): the watch along's door said "22.0" and "Your lineup · 0.0" (live-cards.tsx's padded
   decimal, an old round's alignment): one number as every other view says it ("22", "5.5"); the season grid's totals column now fits
   a long unit ("Streak" ran into the last episode's "13" on Pool Party's end card).
7. **The catalog's letters** changed only with frames (game-types/after/<state>-<who>/, every state as alex, casey and sam):
   points-race, streak, lineup, team-roster and pool-pick on the glance views; before-start, draft-card, finale-card, end-card and
   archived. The bell keeps its letters: the witness world sends no notices, so no frame shows a line.
8. **Route l's steps 13 and 14** (576 (n)): not a regression. The sports live view opens on its own-clock chooser ("Watch from") and
   the walker never picks a start, so the Plays and Stats tabs aren't on screen; lane 1 never touched live-view.tsx or
   watch-from.tsx. The walker's step goes to the sports lane.
9. **Kept and named for the user:** the upright headline beside the italic title; Tonight's names out of caps; the watch along's A
   or B (the story's section 3: we lean A).

## 2026-12-20 · Lane 2, part 1: the race over Standings, everyone's bench, a player's scoring split, head to head's schedule

Lane 2's first part (BACKLOG 577): the design round (l2-intent.md, l2-pfd.md, l2-shape.md) and four of its sets, built and looked at
on W1 Lineup League and W4 Rivals (head to head, five with a computer player) at 390 as alex. Decided in the session loop, the user's
to overturn on lane 2's story:

1. **The bar goes where the race leads** (overturns the plan's "the bars stay under the graph as now"). PFD's R3 and R4: a bar from 0
   made 22 and 21 the same length and was louder than the line; the graph says the gap and the plate says it in words. Each row keeps
   its total and its week ("+1 Ep 5 · ▲1") and gains its line's swatch (`RaceSwatch`). Without the race (one episode seen) the bar
   stays. Rejected: a bar from the lowest total (a cut axis, misread as shares).
2. **A row lights its line; its face opens you and them.** The user's own words (2026-12-20): a standings row, or a line's label,
   lights that person's line. So the row's tap lights (aria-pressed), the 34 px face (a 44 px target) opens the sheet, and a lit row
   shows "You and Riley ›". Rejected: the row opening the sheet as before (the sheet would cover the line it lit).
3. **The plate is the lead's line:** "Tied 2nd · 1 point behind Jordan" (the total is Standings' and the race's: with it the plate
   wrapped at 390); head to head "5th · Riley next · 0 wins, 2 losses, 2 ties" (a bye: "you sit out Ep 6"). "points" for "pts" and
   "behind" for "to catch" in the goal words everywhere they come from (glance.ts).
4. **Everyone's bench on Scores** under each row ("Danny +0.5 on the bench", the most first, three then "+1 more"), only when the
   bench scored; **Left on the bench** on Standings: a row a person, "Could have had 6 more", opening each episode the best differed
   ("Ep 4 · Ori +2 sat for Cristian 0"). The best lineup is the top N by points of who started and who sat; slots and a captain aside.
5. **A player's scoring splits by its points in this game**, never by the moment's name (player-scoring.ts on castWeeks): the lineup
   row "7.5 points · Ep 5 +4 −1" ("nothing in Ep 5" for a 0, never "Ep 5 0"), every spark a signed chart (for above a hairline, against
   below, 0 a dot, one scale for every row so rows compare), the person's sheet's For, No points and Against under the season's sums.
   **Against is Ember (chart-1), never red:** the Red Is For Leaving Rule (losing points isn't leaving); the catalog's "red minus" goes.
6. **The captain is a "×2" quiet tag on the face's corner and "Captain" in the row's line** (no white "CAPT" block: BACKLOG 575.3).
7. **Head to head's schedule** is the engine's (MatchupLogic.view gains `schedule`, read only, from the viewer's copy; check-h2h.js
   passes): Matchup lists every week (the opponent's face, "Won by 3", "Tied", "Lost by 2", "Next" lifted, "You sit out"), then the
   playoffs' rounds and the bracket as it's played. The result is said in the ink ("Riley won by 2"), both benches sit under their
   sides, "You and Riley" replaces "you vs Riley", the other games read "Riley and Ada" with their records in words.
8. **A bank's race starts at its bank** (RaceChart gains `floor`, its number written on the floor's line): the canonical component
   changed in place for both sides, never a twin.
9. **Left for part 2** (BACKLOG 577 (a) to (h)): head to head on the glance views and the reveal, the reveal's Your season race, the
   waivers' three questions, the finale's lines and the bell's frames, the marks, W15 and W20, the after frames and the catalog's
   letters (they change only with frames: this part's are work in progress), the check and its batch, lane 2's story.

## 2026-12-20 · Lane 2, part 2: head to head on every view, Your season's race, waivers' three questions

BACKLOG 577 (a) to (c), built and looked at on W4 Rivals, W3 Couch Cup and W1 Lineup League at 390 (mid, final, mid held and end held;
as alex and riley). Decided in the session loop, the user's to overturn on lane 2's story:

1. **Head to head in names, from the engine's view** (src/lib/game/match-words.ts `matchOf`, from MatchupLogic.view on the seat's
   copy): who's next, the episode you sit out (a median week is no bye), the playoffs' round ("Semifinal", "Final"), out of them (not
   seeded once the seeds are known, or beaten in the bracket), and the last game. Every view takes it: Tonight's card and the Games
   row (the hub standing now carries `match`), the plate, the watch along (the live games read carries the matchup: BACKLOG 572.2),
   the reveal.
2. **Impeccable clarify overturns the shape's "Won"/"Lost" chip between episodes:** the chip column asks one question down every
   row (where do I stand?), so the chip stays your place; the fact says the news in Matchup's own words, then what's next: "Riley won
   by 2 · you sit out Ep 6", "You beat Riley by 3 · Jordan next". In the playoffs the round says it ("Final · Jordan next": reaching
   it says you won); out of them the chip is "Out". While the episode plays the chip is "Up 3" / "Down 2" / "Level" and the row's
   fact "Playing Ada". A playoff tie (the better seed goes through) is "on the tiebreak", never "by 0".
3. **The reveal's head-to-head slide leads with the game:** "You lost to Riley by 2", then "Down to 5th · 0 wins, 2 losses, 2 ties";
   its ladder shows each record ("2–0–2"), never points (the order is by record: points contradicted it). Its winner slide and Your
   season's row speak in records ("You were 5th · 2 wins, 3 losses, 3 ties", "Jordan won the playoffs · you were 5th").
4. **Your season draws the race** (576 (m)): the first points game you finished (wins first), RaceChart (canonical, never a twin), the
   lines revealed an episode at a time (a stepped wipe, none under reduced motion).
5. **"Out of the playoffs" on the plate** with the record in words, for "You missed the playoffs · 2–3–3"; "Finale next" isn't put
   before a head-to-head fact that already says what's next.
6. **Waivers answer the user's three questions on the page.** (1) The head: "Open until Tue 8:00 PM" drawn on the way to the next
   episode (Now, Claims run, "Ep 6 · Wed 8:00 PM"), then "1 to replace · You're 1st in line of 4" / "You may swap 1 player for anyone
   free"; "Claims ran", "Next window opens after Ep 6"; nothing over the quiet card. (2) The plate: "Carter went home" / "Pick a
   replacement · in for Ep 6" (the close said once, in the head). (3) Who's free (waiver-view.ts `holders`, `taken`): an exclusive
   game's free castaways then the taken ones greyed with their team's face and "Riley's" ("One team each"); a shared game's with every
   holder's face stacked ("Anyone can have anyone"). The glance rows keep "Replace Carter" (the move as a verb, action-items' words).
   "close" is the deadline, "run" the process. Outlast's "+2 each vote they outlast" for "+2 a boot".
7. **No white blocks on the waivers page:** the chosen game chip and your place in the picking order are the grey lift with the white
   rule; points lost in its bars are Ember, never red.
8. **Left for part 3** (BACKLOG 577 (d) to (h)), plus: the claim sheet doesn't yet show the holders' faces (the page does); the
   main session's two notes for the check (the race swatch beside the total as a 20 px run of the line, as the sports lane did; the
   lineup row's "Ep 5 0" words checked and the person's sheet found from the row).

## 2026-12-20 · Lane 2, part 3: the finale's push, the marks, W15 and W20, couch teams, the claim sheet

BACKLOG 577 (d) to (k), built and looked at on W1 to W4 in every state (as alex, casey and sam; riley in the final for the playoffs)
and W15 and W20 at mid-season. Decided in the session loop, the user's to overturn on lane 2's story:

1. **The finale says only what's certain.** The engine has no finale scenarios (nothing bounds what one episode can score), so no
   view says "you win if Jenna wins", "nobody can catch you" or "you can't catch Jordan": the glance keeps "Finale next · 2 points
   behind Jordan" (first views never guess). The engine step that would say them is BACKLOG 578.1. The finale push is new: "Finale
   next in Lineup League" / "2nd · 2 points behind Jordan" (head to head "Final · Jordan next"), once, after your reveal of the
   episode before it (push-events.ts notifyFinaleNext, as the end notice is said); someone out of it (out of the playoffs, out of a
   pool) is told nothing. game-types-world.js `notices` writes the bell's real lines through the reveal route, so the bell has frames.
2. **Head to head's plate in the playoffs says the round:** "Final · Jordan next · 3 wins, 2 losses, 4 ties"; out of them "Out of the
   playoffs · 2 wins, 3 losses, 3 ties" (it said "2nd · Jordan next" and "5th · Out of the playoffs").
3. **Double points is said once, in words, on the episode:** the white "×2" block (a white block) is a quiet "Double points" tag on
   the episode's head (the finale's too); the header's rule chip "×2 EP 6" stays (it's the game's rule). Scores' why says what a line
   was multiplied by ("Jelly +9 (×2)", a captain's or the episode's) and "only you" on a start nobody else made, unless the episode's
   line already says it ("Only you started Jenna").
4. **The lineup row speaks Standings' grammar with a sign on every row:** "8.5 points · +1 Ep 5", "+0 Ep 5" (for "nothing in Ep 5",
   which ran past the row at 390), "+4 −1 Ep 5"; the main session asked for "+1 in Ep 5", and "+1 Ep 5" is how Standings and Your
   season already say it. The line wraps to two rather than cutting the split ("Captain · 7.5 points · +2 Ep 5").
5. **A tribe slot's colour is the face's 3 px foot** (it already was: no change); the empty group slot's dashed box stays
   (no-dashed-styling: kept unless the user asks).
6. **Couch teams speak of your team, never a teammate as the one to beat** (W20 found the plate saying "1 point behind Jordan" with
   Jordan on your team): the plate and every glance "1st with Jordan · 0.5 points ahead of Riley and Sam" (modules.ts leadWords'
   `teams`, from each seat's `side`; the hub's rows carry `sidePoints`); Standings opens on a row a team (its faces together, "You
   and Jordan", the team's points, yours with the white rule) over everyone's own ladder.
7. **Episodes won in the show's word, the gap a bare count:** "Tied 2nd · 3 episodes won · 1 behind Jordan" (it said "1 episode won
   behind Jordan"); the Games row said "21 weeks won" (the hub read points as weeks): the hub's rows carry `weeks`, the chip is the
   place as every lead's. A card kept before `weeks` and `sidePoints` existed reads as before until it's made again (no real game is
   won by weeks or teams; no CARDS_FORMAT bump).
8. **W15 is a lineup won by episodes won**, not the plan's pick with a card of objectives: the fixture's picks score nothing on a
   card (BACKLOG 578.2), so objectives' ticks wait for lane 5's witnesses. W20 is Lineup League with a slot a tribe, a captain ×2,
   double points on the next episode and two couch teams. Both are game-types-world.js `--pairwise`, off by default so the other
   frames keep the four witnesses they were taken with.
9. **The race swatch moves beside each row's total, a 20 px run of the line** (the main session's note; race-chart.tsx changed in
   place exactly as the sports lane's e7806f52, so the two branches merge clean).
10. **The claim sheet shows what Who's free shows:** the holders' faces on each photo (a shared game) and, in an exclusive game, the
    taken greyed with whose at the list's foot ("Taken · one team each"); "points" for "pts" across the waiver page.
11. **The check** (Impeccable critique A with its detector B, PFD evaluate, a cold read; the detector found nothing) and its one batch:
    the waivers page said "Open until Mon 6:46 AM" where the Games row said "Tue 8:00 PM" (season-waivers.ts now stamps the next
    episode's air time; game-types-world.js stamps its stored week as an app write would); Rivals' plate shows the bye over "Lineups
    locked · results when they're in"; under couch teams everyone's own ladder ranks by their own points (no movement arrows, which
    compared team places); "one team each" / "anyone can have anyone" in the waivers head; head to head's graph "a tie counts half";
    the main session's notes: "No claim? Ori comes in Tue 8:00 PM" with Ori's face for the rule, the claim sheet's moment whole.
12. **A backspace byte in cardWords' regex** (part 2's edit wrote `\b` as 0x08) made riley's Games row in the final "Finale next ·
    Final": fixed, with a test.
13. **Left, with who takes each:** BACKLOG 578 (the finale's scenarios as an engine step; objectives' witness; a bye on My team; an
    empty tribe slot's "All set"; the person's sheet's quiet episodes; Standings by the game's rule, the user's; old cards; the
    swatch read as a minus, the user's).

## 2026-12-20 · Lane 3, part 1: Outlast (W3), the draft board kept, one rule, one number

The round (l3-intent.md, l3-pfd.md, l3-shape.md), built and looked at on W3 Couch Cup as alex at mid-season, the final and the end.
Decided in the session loop, the user's to overturn on lane 3's story:

1. **The draft board lives on Standings, under the season grid** (and under Final at the end, read-only when archived), headed "The
   draft board", not a fifth tab (four fill 390) and not My team (it would show only yours). A column a seat in draft order, a row a
   round ("1st", "2nd", "3rd"), each pick's face with what that castaway has earned in this game since, whoever held them (A1: how
   the pick has done); grey with "Out Ep 5" once gone home, "Dropped Ep 4" where its drafter let it go (a trade or an add/drop; a
   replacement for one who went home isn't a drop); your column on the chosen lift; each column's sum at its foot; one line "Sam
   drafted best · 16 points from their picks"; the single best pick (most points, ties to the later pick) named "Best pick" in the
   good colour. From GameView.board (game-view.ts boardOf: the draft's log, keepers first, a price, a draw; a draft before the log
   shows its picks "in no particular order"). A heading, not a kicker over one (Impeccable's craft floor bans the eyebrow).
2. **Outlast's rule is one sentence:** "Each castaway earns a point every time someone goes home before them, so the more of yours
   still in, the faster you climb", short form "2 still in · +2 each time someone goes home" on Standings' rows and My team's head;
   Rules' "plus 1 every time someone goes home before them". "Boot" and "vote they outlast" go (one show's slang, A2).
3. **One number a fact:** the season grid's Outlast square is the episode's points (the engine's step, the number Scores and the race
   show), the red dot kept for one of theirs gone home; it showed how many were still in, so alex's row read 2, 2, 2, 2, 2 beside 21.
   Scores' row says what its number holds when side bets are in it: "+2 still in · +4 side bets" (and "+3 to start" on the first
   episode), only when the rest is exactly the bets (A5), never a guess.
4. **Outlast's Standings lead with the race** (RaceChart, while the season runs), each row's swatch by its total, the total tapped
   lights its line; the episode's "went home" faces follow it.
5. **The watch along's row is your team as held:** a castaway traded or dropped isn't on it (live-games.ts filters formerRoster's
   trades), so it says "2 of 3 still in" as My team does; under each face "Still in" or "Out Ep 5", never the season's total as "+6".
6. **The finale's "Who wins?"** shows on the finale's eve whether or not the finale counts double (league-moments.ts finaleAhead; it
   waited for a ×2 an Outlast doesn't have, so the real Couch Cup's call had no panel), and stays quiet (no yellow) while a sooner
   move is due (waivers' Tue 8:00 PM before the call's Wed 8:00 PM: one yellow a screen). At the end "Your season picks · Who wins?
   No call · Sharonda won" (built before). W3 in game-types-world.js now asks it as the real game does (3 points, opens { last: 1 }),
   and carries a draft log (each seat's picks best first, snake order), so later lanes' W3 frames at the final and the end change.
7. **The merge, a quiet tag** "Merge" on Scores' episode head for the first episode after it (GameView.merge); nothing on glance views.
8. **"points", never "pts"**, on Your team's rows and the episode recap line ("Ep 12: +1 point · 1st").
9. **Noticed, not this lane's or left:** the shot order matters in the final state (the watch along's shot starts Ep 13 airing, so
   frames after it see waivers "after the finale"; shoot the page before the watch along); the finale call's Pick/Stats switch has a
   white plate for its chosen side and "pts/ep" on its faces (BACKLOG 579); the glance views name waivers as Couch Cup's move in the
   final, the call one tap down (the soonest lock wins).

## 2026-12-20 · Lane 3, part 2: W5's auction and best ball, the season call, the switch's lift

Built and looked at on W5 Best Ball Bash (new in game-types-world.js, every state but the draft) and W3's call, as alex at mid-season
and the final. The shape is l3-shape.md "A part 2" (A7 to A12). Decided in the session loop, the user's to overturn on lane 3's story:

1. **W5 is an auction of $100, pick 3, the best 2 count, waivers one team each that replace whoever goes home.** Settled by the
   engine (AuctionLogic.settle: ownership, the draft's log with each price, state.auction) from sealed sheets: a pre-season favourite
   order dealt so each seat chases its own three, each spending its money its own way ($58 to $4). Each week's waivers run in its
   history (the free castaway with the most points, logged as replenish), so mid-season alex owes one (Carter, Ep 5). Four teams of
   four took 16 of 18 castaways and left nobody to replace with: three each leaves six free.
2. **An auction's board is "The auction":** "Jordan bought best · 10 points for $45", no round labels, the price under each pick's
   points, "for $45" under each column's points, the best buy (most points a dollar) named in the good colour (A7).
3. **Best ball is a moments game everywhere** (A8): its castaways' points were Outlast's still-in points ("6 points" each on the
   board: game-view.ts castOf read a game with no lineup as an Outlast), and its reveal told "2 of 4 still in · Sam lost Carter"
   (episode-view.ts). Both now read it as a lineup whose best count. No "Left on the bench" for best ball. Its kind "Auction ·
   points" (a plain best ball "Best ball · points"), its tag "Best 2 count" (PageFacts `best`, `auction`).
4. **The waivers page shows the game's own points in a moments game** (A9; an Outlast keeps the season's facts).
5. **The made call is a mark on the finale card** (A10): "Your winner: Linnea · still in". Unmade, it was already the move once the
   sooner waivers were done; at the end the end card says it (the world now writes the answers: alex Linnea, riley Sharonda).
6. **TwoWay's chosen side is the `chosen` lift** (A11), for all five of its switches, not only the finale call's.
7. **"2.9 an episode"** under a pick's face, never "2.9 pts/ep" (A12).
8. **The race swatch is gone from Standings** (lineups' and Outlast's), as the sports lane settled; a lit row rings its face in its
   line's colour.
9. **The strip's long move titles wrap by their words** (a title over 24 characters isn't glued with no-break spaces).
10. **Noticed, left:** the Games row truncates "Replace Aaliyah and Alexis · locks Tue …" (rows hold one line by design: the check
    weighs "Replace 2"); My team shows two yellow asks for one waiver move (the Replace strip and the card's "Replace all 2", lane 2's);
    "Your claims are in" over a card saying "Your claim's in: Maggie" when two are in (one named); best ball's watch-along row says
    "2 of 3 still in" (lane 2's `best-ball` module, "Your best 2 scored 14 points", isn't built); the `$34 left` budget glance while an
    auction is on has no witness (W5 isn't in the draft state's couch).

## 2026-12-20 · Lane 3, part 3: best ball counted, the pairwise witnesses, the cut said plainly, the market's one number

Built and looked at as alex at mid-season (W5, W14, W14b, W17, W18 behind `--pairwise`) and the final (W3's call, W5). The shape is
l3-shape.md "A part 3" (A13 to A18). Decided in the session loop, the user's to overturn on lane 3's story:

1. **Best ball says who counted (A13, the catalog's `best-ball`):** its glance "Ep 5: your best 2 scored 4 points" with "Danny and
   Maggie counted" under it ("Ep 5: none of yours scored" on a blank night), on My team's head and the glance's move line; each
   castaway's row "1.5 points · counted 2 of 5" (of the episodes they were yours); the watch along's faces carry tonight's points, the
   counting ones "+3 counts" in the good colour and the rest dimmed, its line "Your best 2 · 3 points so far" (before any, "Your best 2
   count tonight"). The word "counts", not a tick (a tick means one thing everywhere).
2. **W14 is two games (A14):** the engine refuses a race beside secret roles or the top twist (a seat past the line, or knocked out,
   would still score or choose). W14 "Race to 50" (a race, about where a good lineup ends the season, with a bounty) and W14b "Secret
   Roles" (one Traitor, 2 points each time someone a Faithful holds goes home, revealed at the end; the top scorer's twist). The
   bounty needs research's who-voted-for-whom, which the fixture has none of, so "Bounty on Jenna" has no witness yet.
3. **A cut said as safe or not (A15, cut-line's "Safe or not"):** the plate "At risk · 1 point from safe" (it was "2nd · 1 point to
   climb" for the seat the next cut takes) and "2nd · safe · 3 points above the cut"; Standings' divider over those already gone
   "Already cut" (two lines said "Cut"). A seat knocked out (a cut, a race, one left) is out on every view: the table's `outAt`
   (the Games sheet read "Still in · 4 left" with two cut).
4. **A race says yours first (A16):** "Tied 2nd · 29 to go · Jordan needs 28" (it said only the leader's).
5. **A market's one number is worth, in its money (A17):** "2nd · worth $106 · $74 behind Riley"; no points race over it, no "+1 Ep 5"
   beside a worth, no "Left on the bench" (points don't decide it). Worth over time (the catalog's E and F: prices over time) needs a
   worth series in the read: not built (BACKLOG 579).
6. **The made call on the chip row (A18):** while the finale plays, the row says "Your winner: Linnea · still in" before the lead's
   fact (the live read's `call`).
7. **Noticed, left:** the redraft stage (W17's second half) needs a game in stages (a parent league and a league a stage, through the
   engine lab), which the world doesn't make yet; the guillotine's Games row still leads with "Still in · 2 left" (still-in's words
   have no cut: "At risk" is the page's); the race has no line graph with the finish (its bars carry the finish); best ball's header
   tag "Best 2 count" didn't draw on W5's page at mid-season.

## 2026-12-20 · Lane 3, part 4: the redraft stage, a stage's end, the cut on every view, the check's batch

Built and looked at as alex at mid-season (W5, W17, W17r and its two stages, W20, W3) behind `--pairwise`. The shape is l3-shape.md
"A part 4" (A19 to A24). Decided in the session loop, the user's to overturn on lane 3's story:

1. **The redraft stage is witnessed (A19):** W17r Cut & Redraft (game-types-world.js redraftStages), a game in stages made as the
   engine lab makes one: a guillotine over Ep 1 to 4, then "New draft" from Ep 5, each stage a snake draft of three with its own log
   and board. Numbered spans, not "to the merge": the fixture's merge is Ep 6, so at mid-season a phase split would show a New draft
   with nothing played; numbers give the overall a scored second stage.
2. **A stage's end isn't the game's (A20):** a finished stage shows no next cut (game-twists.ts nextCut: none past the game's own last
   episode; this also fixes any guillotine whose game ends before the season), "+4 in Ep 4" not "in the finale", no Again, "Stage
   over after Ep 4 · you were 4th · −4 points" on its end card, and no "Final" card on Tonight.
3. **A stage is never a game of its own (A21):** the Games sheet drops stage leagues (they showed as blank rows); Tonight's card for a
   game in stages leads with the overall, the stage named first ("New draft · 2.5 points behind Riley", chip 4th); a stage's own page
   says "A stage of Cut & Redraft · 4th overall", a tap back to it.
4. **The cut on every view (A22):** the Games row, Tonight's card and the watch along say the page's "At risk · 1 point from safe"
   (modules.ts cutSide; the hub's lead keeps the cut rule, hub-standing.ts; a card kept before falls back to still-in's words until
   it's made again); at risk names when: "· cut after Ep 6".
5. **The header's tags against its own line (A23):** best ball's "Best 2 count" was dropped against a short line the header no longer
   shows. Best ball's line now says how it scores: "Your best 2 count each episode · most points wins".
6. **An empty group slot (A24, BACKLOG 578.4):** a move while the show has a group to pick ("1 to do", its chooser drawn whatever
   the strip leads with); after the merge "No tribe · No tribes to pick now · it scores nothing", in the show's word ("Tribe slot").
   The castaway's sheet lists every episode they played, a quiet one "Nothing scored" (578.5).
7. **An Outlast's "Who wins?" leads with the show's big wins** (lead.ts byPlace): its own points an episode are everyone's still in
   alike, so "2.9 an episode" said nothing.
8. **The check** (Impeccable critique A 21/36 with the detector B as isolated sub-agents, PFD evaluate 51 to 74, a cold read that
   answered the three waiver questions "sure": open until Tue 8:00 PM; replace Carter with Mike or Sharonda; exclusive, from "Taken ·
   one team each" and the greyed owners) and its batch: one ask for a replacement on My team (the strip isn't drawn over the waiver
   card), "Claims close" on the card as on the strip; the board's verdict a fact ("Sam's picks earned most · 16 points", "Riley's buys
   earned most · 10 points for $45": "drafted best" beside 4th place read as a judgement against the standings) and its feet "from
   picks" / "from buys" (it said "points" under 7 where the standing was 14); an Outlast's rows say their count ("2 still in"), the rule
   once under them; the world's auctions keep no lineups (the critique's P0, "Eric on your bench", was the fixture's leftover lineups).
9. **Left for part 5 (BACKLOG 579):** a best-ball castaway's points differ between My team and Castaways (6, castawayEventStats) and
   the waivers page (7.5, PriceLogic.points); the overall's bars by stage (a loss drawn as length; a zero line or "Guillotine −4 · New
   draft +6"); the Market's rows in dollars; the claim sheet with four or fewer free (two cards, "Claim Mike"); waivers' Back and its
   clipped game chip; the grids' key (boxed cells, red dots); the sparklines' label; the stage page's track; then the after frames,
   the catalog, the grid and the story.

## 2026-12-20 · Lane 3, part 5: the check's batch finished, one number each, the watch along's top, italic headlines

Built and looked at as alex at mid-season behind `--pairwise`. The shape is l3-shape.md "A part 5" (A25 to A33). Decided in the session
loop, the user's to overturn on lane 3's story:

1. **One number for a castaway (A25):** a game scored by moments says its own table's points on every view, the waivers page and its
   claim sheet and castaway sheet too (they read the season's stats, counted at the couch's first moments game's table: Jelly 7.5 on
   Best Ball's waivers where its own table and My team said 6; W20's 7.5 was its own table, not the same one).
2. **The overall's bar is the total (A26):** from a zero line, the stages in words ("Guillotine −4 · New draft +6"), no legend, hatch or
   footnote. Chosen over a diverging bar (a stage's gain beside its loss still drew alex's 2 longer than Riley's 4.5).
3. **A stage's page shows its rail, lit (A27)**, and a stage done says "−4 points · 4th".
4. **A market in dollars (A28):** "$44 · down $9 in Ep 5" in words (the craft floor: no glyphs for icons; arrows read as decoration),
   no points spark. **Who comes in with no claim is named** on the game page's waiver card in every game ("Kristin comes in").
5. **The claim sheet distilled for four or fewer free (A29):** no slider or dropdowns, Taken folded to one line, backups only past two
   free, "Claim Mike".
6. **Waivers' frame (A30):** Back names the game; up to four chips wrap, more scroll faded with the chosen in view.
7. **Keys (A31)** under the season grid's tiles and over My team's sparks ("Last 5 episodes").
8. **One deadline, one tag (A32):** Tonight's strip tags a claim by its deadline's day ("TUE"), as Home does, two titles only while they
   fit two lines.
9. **Words (A33):** the race's chip the place and its line the distances; "a cut every 2 episodes"; "Vote-outs take 2" for "Bounties";
   best ball's "didn't count" for "on your bench".
10. **The watch along's top is layout A (the user, 2026-12-20, "I'd take all your recs"):** layout B (the swipe pager, `?wa=swipe`) and
    its dev switch are taken out (watch-overview.tsx SwipeTrack, useSwipeTry, YoursRow's card form; game-types-shots.js's `swipe`).
11. **Headlines are italic (the user, 2026-12-20):** "JORDAN WON", "UP TO 2ND", "YOUR SEASON", "NOBODY WENT HOME", "FINAL SCORES ARE
    IN", "LAST TIME ON" and the champion plate's title, like every other broadcast cap (DESIGN.md Typography, Headline). A name on a
    picture stays upright.

## 2026-12-20 · Named styles: the roles in one file, the lossless rename, the ratchet

The user asked whether a title's or subtitle's font could be changed in one place ("partly" was the honest answer) and approved the
fix ("I'd take all your recs"). docs/design-round/named-styles-inventory.md has the roles, counts and decisions; the specimen of the
open ones: https://claude.ai/artifact/Kumqh9wTSP2VmAkBUNtk4y.

1. **A role is a class carrying its whole look**, its face through `--font-display` (the broadcast layer) or `--font-body` (the
   reading layer). Sizes are literal in the role, not a step's variable, so a subtitle's size changes without moving every 13px text.
   New roles: type-title, -sheet-title, -bar-title, -section, -tab, -sub, -row, -small, -body, -button; the existing ones gained the
   family. No role sets a colour.
2. **A utility beside a role wins over it** (Tailwind emits a multi-property utility first). That is the rule for a place that
   differs; the places that differ today are the scale's decisions, the user's.
3. **Nothing moved, by construction where possible:** today's dominant value is each role's value; a place that inherited a line
   height keeps it with `leading-[inherit]`; Btn's callers whose size never applied lost it; a section head stays upright in a sheet
   (the nested `.nd` rule) until the user decides.
4. **The rename refuses to change a winner:** Tailwind sorts every hand-typed size before every named one, and the named ones by name
   (badge, body, body-small, detail, row), so where two sizes meet on one element the rename could flip it. rename-tokens.js reads
   every class expression and component pass-through and leaves such a line hand-typed (7 places, two of them latent bugs, listed).
5. **The pixel check runs from a fresh world per side** (pixel-diff.js): a world shot twice in a row drifts (a watch session the
   first run starts, a clock, a live bar's 64px), so each side is world down, up, every view. What still differs is the world's own
   (faces resampled, a person's colour, a deadline set from the world's start, the watch clock), sorted by size of region and looked
   at; one real change was found (Btn and text-sm) and fixed.
6. **The ratchet is ESLint's own suppressions file** (style-baseline.json), not a custom counter: a file's count up fails, down fails
   until pruned, a new file starts at zero.

## 2026-12-20 · Faces for everyone (BACKLOG 600)

The user asked: "start assigning users random avatars (and allow them to upload their own or pick from the bunch as long as no one else
on the couch has the same) it makes user's squares more identifiable", and picked Open Peeps (DiceBear's `openPeeps`, Pablo Stanley,
CC0) from the sample sheet. The story: https://claude.ai/artifact/7whn8ampbC1ZYjUD8kLtyq.

1. **Drawn in the app, only the choice kept:** `user_settings.face` (0485): null for the face the person's id makes (everyone's by
   default, no backfill), `initial`, or `openPeeps:<seed>` from the bunch (src/lib/faces.ts). The SVG is made in the browser from the
   seed (src/new/ui/face-art.ts, cached a seed) and laid over the person's colour, so the colour still says who it is.
2. **Framed on the head:** scale 120, lifted 6, no masks. **longAfro and longCurly are left out** of the heads: at 30 px their hair
   filled the tile and left no colour (Alex's squares were black blocks). Every other kind of hair stays.
3. **The bunch is shared** (96 seeds, 23 a page with "More faces"), so a face one person wears can show as taken to the rest of their
   couches: dimmed with the wearer's name, a tap says whose, and the profile route refuses it (409). Where two on a couch wear one
   face anyway (picked before they shared a couch), the second in id order shows the face their id makes, as colours do (distinctFaces).
4. **A tap tries a face on, Wear it saves:** the big face and the sheet's foot show it at 30 and 46 px ("How your couch sees you");
   Keep mine puts yours back; the toast after has Undo. Choosing a face removes an uploaded picture; the foot says so before Wear it
   (Undo can't bring a picture back). Upload still shows over any face.
5. **Where faces draw:** PersonTile, Avatar (and so FaceStack, Faces, the reveal's plates, chat, the couch feed) and a new PersonFill
   for a box of any size (a Squares square). Outside a page's look, PersonTile now honours a person's own colour and face (it used the
   id's colour only). **Squares:** each taken square is its holder's face; yours keeps the white rule over it, the live and paid
   squares ring it. **Kept as letters:** TinyFace (the TV guide's 18 px, streaming's 16 px) and the name plates' angled tag.
6. **Screenshots:** real-pictures.js no longer uploads persona pictures for the zt people; they wear their default faces
   (`FACES=initial` for a before frame). faces-shots.js shoots the profile's picker (settings, profile, picker, try, taken).

## 2026-12-20 · The type scale: the twelve decisions applied (BACKLOG 601)

The user, on the specimen (https://claude.ai/artifact/Kumqh9wTSP2VmAkBUNtk4y): "take your recommendations on all 12". Applied in one
commit (7e442cba): the roles' values, the hand-typed places moved by scripts/design-system/apply-scale.js (a one-off, in git
until 2026-12-23), the ratchet pruned. The story: https://claude.ai/artifact/KzjDndoKtCrZqBQmMSFfih; what each became: named-styles-inventory.md
"Settled"; DESIGN.md's Typography and Named styles. Decided in the session loop:

1. **Only intrinsic elements were moved.** A named step beside a component's own size can flip which one wins (Tailwind sorts named
   steps after hand-typed ones), so a size passed to a component was left; few, and the ratchet stops new ones.
2. **A muted 14px line right under a title stays 14** (it is a subtitle now that subtitles are 14); every other muted 14px line went
   to 13. "Right under" is the element just before it carrying a title's role or weight.
3. **Numbers snap to the nearest step** (14 to 18 to 15, 19 to 24 to 22, 25 to 28 to 26); 12 and 13px numbers inside a small line
   follow the line, 30px up are scores.
4. **The pixel check** (pixel-diff.js, threshold 8; before and after each on a fresh mid-season world, 33 frames as alex): all moved,
   10 changed height (Tonight 26 px shorter, the waivers page and claim sheet 52 px shorter, W1's Standings 6 px taller). The first
   before frame of Tonight was shot while it loaded (a cold compile): re-shot on the old code before comparing.

## 2026-12-20 · Lane 4, part 1: the round, W6 and W7, the pool's three leftovers, a season a row a person, hearts first

The round (l4-intent.md, l4-pfd.md, l4-shape.md, run by a sub-agent through intent:organize and journey, perception-first-design:solve
and impeccable shape on the before frames), built and looked at as alex at mid-season on W2 Pool Party and W7 Nine Lives. Decided in
the session loop, the user's to overturn on lane 4's story:

1. **Two new witnesses behind `--pools`** (game-types-world.js), not on by default: W6 Pick Two (Weekly Picks, two a night by moments,
   the first episode and the finale double) and W7 Nine Lives (3 lives, one mulligan, one buyback for 2 points, a second pick that
   counts every night, last one standing). Off by default so other lanes' frames and check-moves-run's three due moves keep theirs.
   Picks are written by hand (handPicks) so mid-season tells: alex's mulligan in Ep 4, riley's life in Ep 5, jordan bought back after
   losing three by Ep 5, riley's and sam's Ep 6 picks sealed.
2. **Picks steps one past the last result** to the next episode's own page (piece 6's shape §4): "Ep 6 · Locks Wed 8:00 PM", "Picks
   show when it locks", each person "Picked" or "Not yet", your "Not yet" a door to My pick. It still opens on the last result (A3's
   "opens on the next episode while picks are open" and Nudge's move are left).
3. **A pool's Castaways opens on Picks** (when you last picked each, "Ep 5", your open pick underlined; how often the couch picked
   them on decided nights), and **the castaway sheet's foot is the pick**, one yellow "Pick Danny for Ep 6", saved at once with the
   toast's Undo, as My pick saves.
4. **A pool's season is a row a person under its ladder** (PoolRuns): without lives the run chart (a cell an episode, the break an
   outlined gap, the best run underlined, yours in the ink, others' runs now brighter than their past); with lives, each night's lives
   as a bar (PFD's rows over Intent's stepped lines), a mulligan's night ringed. Cells are 18 px buttons opening that night's castaway
   (the 44 px target is left). The read carries each night's lives (RowPick.lives, from the engine's history).
5. **The face grid moves to Picks** as "Every pick" (Standings has the run chart now); its glyphs are left for the next part.
6. **Nine Lives leads with hearts:** the plate "Tied 1st with Sam", the hearts, "9 points", "1 life ahead of Riley" (pool-words.ts
   livesWords), no streak. **The points stay on the plate** against the shape's "no points": the user asked on 2026-12-10 for the
   pool's balance to show; they read "points", never "pts". The ladder's line says the latest thing ("Mulligan used Ep 4", "Lost a life
   Ep 5 · mulligan used Ep 2", "Bought back in Ep 5 · −2 points"), points only to split a tie.
7. **Noticed, left (BACKLOG 608):** the ladder's Nudge truncates Nine Lives' lines (A3 moves Nudge to Picks); Nine Lives' run counts
   picks, so "9 in a row" after 5 episodes (the shape's named choice B); a W6 row on the watch along says only "Tied with Riley" (A21).
## 2026-12-20 · Lane 4, part 2: the move in the game's words, your pick on every card, one sealed gate, used, Nine Lives' My pick, streaks by nights

Built from l4-shape.md and looked at as alex at mid-season on W2 Pool Party and W7 Nine Lives (.ui-atlas/stories/game-types/l4p2-wip/,
l4p2-wip2/). Decided in the session loop, the user's to overturn on lane 4's story:

1. **A1, one rule for the move's words:** src/lib/game/move-words.js (`pickAsk`, `pickSet`, `pickAskOf`; CommonJS so the reminder job
   reads it): "Pick who stays", "Pick who stays and a second", "Pick 2", else "Make your pick". action-items.js writes it as the pick's
   text, so the Games sheet ("Pick who stays · locks Wed 8:00 PM"), Tonight's cards and strip (moveCard: the ask, then "locks ..."),
   Home and the push read one rule; glance's due title is the same function and its set title "Your pick: Danny". Left: Nine Lives'
   row cuts ("Pick who stays and a second · locks Wed…") at 390 (the check's batch).
2. **A2 on Tonight's card:** last night's pick says its result ("Stayed" in good, "Went home" in live), never "Your pick" on a decided
   night; the next pick sits beside it: due, a quiet empty square with the ask and the lock; set, the face with "Your pick". The whole
   card stays one toggle (a button can't hold another), so the row isn't a door to My pick: the strip and the needs-you dot carry the
   move. The watch along's row with none at the lock: "No pick for Ep 6 · counts as a wrong pick".
3. **A3's rest:** Picks opens on the next episode while picks are open; the Nudge (a shared `useNudge`) moves to its "Not yet" rows and
   leaves a pool's ladder, so Nine Lives' lines fit ("Lost a life Ep 5 · mulligan Ep 2"). The shape's "commissioner only" isn't taken:
   BACKLOG 321 gave the Nudge to anyone on the couch.
4. **A4, one sealed gate:** the live read (live-games.ts) seals another's pick until the episode's lock passes by the real clock
   (`sealed`: the door says "Picked · shows at the lock", a quiet square, never "?"); Picks says "Locked · picks show as it plays" once
   locked. The game read still says only who picked (weekProgress, "never what").
5. **A5:** every blocked face says "Used Ep N" (back to back's "Picked Ep 5" folded in); under My pick's head one line, "4 you haven't
   used · then everyone's back" (cycle) or "Used ones can't be picked again" (never twice), W6's "N used this time round" gone; the
   engine's eligibility walks only the game's own episodes (`inPlay`), so a game starting at Ep 6 has nobody used before it.
6. **A10, Nine Lives' My pick:** the slots "Your pick" and "Also stays" on Raised, the one a tap fills the chosen lift (no dashes, no
   green ring); the page's tribe grid (PageFaces, used dimmed in place) instead of the stat-sorted 3 across with "0×"; once both are
   set, "Jenna and Ori · both must stay, or you lose a life"; the 42-word paragraph, "+1 a right pick" and the hearts row under the
   faces go; "Your extras" at the foot ("Mulligan · used Ep 4 on Brady", "Buyback · ready · costs 2 points"). Left: the save button
   ("Choose who stays"): a tap saving a second pick needs the second's write in the page's tap path.
7. **The main session's B, a streak counts nights** (its call, the user's to overturn): Seq.poolNight adds one a night survived however
   many of its picks were right (each right pick still scores); a forgiven night keeps the run. Unit cases in sequence-week.test.js,
   pool-parts' second-pick case updated (bo's two right: streak 2, not 3). Nine Lives' STREAK reads 5 after 5 episodes (was 9). Its
   screens reviewed (UI-REVIEW-MAP): the ladder, Every pick, the run chart and the plate, alex at mid. Nothing scores differently, so
   the long checks wait for lane 4's end as the main session asked.
8. **Fixed zt faces** (the main session): real-pictures.js gives each zt person a fixed Open Peeps face and colour by first name
   (LOOKS), so a person looks the same in every world and frame.
9. **"2 points ahead of jordan":** no code lowercases a name (gapWords takes the seat's first word); new-fixture names its seats by key
   ("jordan") and only real-pictures renames the zt_nd accounts, so a world without it (the Reddit lane's) shows lowercase seats. Left
   as fixture data.

Checks: tsc, eslint on the touched files, the unit files (the local database's round trip in game-spec fails before and after: not a
regression), check-moves-run, check-reveal-wait (pace, airing, steps), check-h2h, check-mini-stages, the walker's g and h. No long
checks (no score changes).

## 2026-12-20 · Lane R: Reddit in the watch along (the finder, the thread from your mark, spoiler tags, Hide names)

The user's four asks of 2026-12-20 (branch `redesign-reddit`). Shape: docs/design-round/reddit-chat-shape.md; the story:
https://claude.ai/artifact/662LDUbHeSgx5RA4EgbnwR.
1. **The finder works from what the app knows of the show, for every show:** the season's number, the edition's country (the
   listing's), the season's name, the finale (an episode titled so, or the season's count), the airtime's zone. Titles naming another
   edition or season are never the one (r/TheTraitors holds AU, NZ and USA threads); the official thread over a fan's, a spoiled twin
   ("FULL SPOILER", "SPOILED") below the plain one. Searches use the whole words Reddit matches (S03E02 OR S3E2 OR E2 …, "Episode 2"),
   a time filter wide enough for the airdate (week to all), a date search for shows titled by day (Big Brother).
2. **A schedule's airtime can be off:** a title sure of its season and number is taken up to 12 h either side; one posted 3 h or
   more before the airtime times its comments from its post (never earlier than said); one posted after keeps the airtime.
3. **No subreddit on the desk means "find it by name"** (Reddit's subreddit search: the biggest named as the show, its network's word
   allowed, plus its edition's own); the desk takes up to three, or "-" for no Reddit. Post-episode threads stay out on purpose.
4. **The thread up to your mark replaces the last 8:** at your pace (top N a minute, or all with the newest 1,500), on opening and on
   a jump, never a pause. The thread's top 500 once, then in order 6 pieces an ask; asked again every 4 s only while filling; edge-kept
   once whole. The pacer starts 75 s back so nothing between the history's whole minute and your moment is skipped.
5. **One cover for both spoiler tags and names:** the spoiler shield's held hatch with its edge, the words' width, unreadable, a tap
   shows that one with a faint fill left. The check's one fix added the edge (the hatch alone was faint on the chat's ground).
6. **Hide names:** Settings › Watch along, "Hide names in Reddit comments", "Cast and players · tap one to see it", off by default
   (migration 0486, renumbered from 0485: faces took 0485). The cast comes with the thread's read (names only, everyone the season had: nothing says who's still in); a
   sport's players by surname. An everyday word as a name only with a capital; one letter off for names of five letters or more.

## 2026-12-20 · Lane 4, part 3: part 2's leftovers, the glance views first-class (the door, the chip, the reveal, the bell), the lifecycle cards, W6's words

Built from l4-shape.md and looked at as alex, casey and sam on W2 Pool Party, W7 Nine Lives and W6 Pick Two
(.ui-atlas/stories/game-types/l4p3-wip/, l4p3-wip2/ (with mid-held-alex: the reveal), l4p3-wip3/ (casey, sam), l4p3-life/ (before,
final, end, archived), l4p3-w6/ and l4p3-w6b/). Commits 1ef62a40, 3b4a0a55, f651d90e, a787cd46. Decided in the session loop, the user's
to overturn on lane 4's story:

1. **Part 2's leftovers.** Nine Lives' ask is **"Pick 2 who stay"** (both must stay; "Pick who stays and a second · locks Wed…" cut on
   the Games row at 390). A pool's **second pick saves on its tap** (dock.tsx `secondNow`, Undo in the toast; the first set, the next
   tap fills "Also stays"), so the page's "Choose who stays" button is gone. The castaway sheet's foot says the set and used states in
   one quiet line ("Your Ep 6 pick", "Also stays · your Ep 6 second pick", "Used Ep 4 · back once you've used everyone" or "· can't be
   picked again"); with the first set, its yellow is "Danny also stays · Ep 6" and "Make Danny your pick instead" is quiet. Tonight's
   card staying one toggle (not a door to My pick) stands from part 2.
2. **A6's and A7's rests.** Castaways' Picks chip: the column is "Yours", "Used Ep 3" (your open pick "For Ep 6"); the order stays the
   column's own sort (the "Still in" filter already keeps to the still in). The ladder names the best run's span: "5 in a row now",
   "Best 4 · Ep 1 to 4 · ended Ep 5", "Now 2 in a row · best 4, Ep 1 to 4". **Every pick** (Picks) is the faces alone: names whole (five
   wider columns, earlier ones a scroll left), no tick or cross (the dim says went home; the cell's sheet says it), no Ep 6 column (the
   page above it) and no STREAK column (Standings'), no legend. The run chart's cells **fill their pitch** (20 by 24, no dead gaps): the
   shape's 44 px target can't fit 13 columns at 390.
3. **A11, an extra only while it can save you,** on the glance line (glance.ts): "mulligan ready" while one is unspent; on your last
   life with a buyback left, "buyback ready · 2 points". Alex at mid carries none (mulligan spent Ep 4).
4. **Lives said as a place and a gap on every glance view** (glance.ts, and modules.ts `still-in` for the watch along and the bell):
   "Tied 1st with Sam · 1 life ahead of Riley", as the plate says it; Tonight's card had "Still in · 3 lives left" beside its "3 lives"
   chip. Alone still in: "Still in · 2 lives left". A watcher reads who leads on lives, every one who shares it ("Alex and Sam lead · 3
   lives"), never one of several (A18). The plate's tie names only who shares your place (sam's plate named Alex, whom points put 1st).
5. **A12, the night with what it cost** (Picks, a pool on lives): "Carter went home · Riley lost a life · Jordan's lives ran out, bought
   back in for 2 points"; a mulligan that saved someone says so. A second pick sits under its own castaway as "Sam also" (pickedOf's
   `also`), each castaway's row its own fate (a second gone home no longer marked the first's row). "Stayed ✓" and "Went home ✕" lose
   their glyphs.
6. **A13, hearts on the chip** (the watch along): a lives pool's chip is its hearts, up to four (10 px; 12 on a lone game's wide chip),
   past four the number. One `Hearts` part (src/new/ui/hearts.tsx) replaces board.tsx's and league-page.tsx's twins.
7. **A14, the door a row a person** (live-cards.tsx Picks; live-games.ts gains each seat's last five nights, lives, the second pick and
   the pool's lives): face and name, tonight's pick as a 32 px face ("Picked · shows at the lock" when sealed, "Not yet"), then the last
   five nights as cells or the hearts. Gone: "NO PICK", the "EARLY" tag on a pool's card, the bare streak number, "Streaks still going
   grow by 1 at the end". Left: your row's empty pick isn't the move's button (the door has no way into My pick yet).
8. **A15, a pool's reveal slide** (reveal-slides.tsx PoolNight): the pick's face at 120 px, "Ori stayed" (the engine's read says
   "stayed" for "survived"), then the run's cells with the new one filling and its number in the score type, "in a row" beside it; or the
   hearts at 40 px with tonight's one emptying, and the night in words ("You lost a life · 2 left", "Your mulligan saved you", "Your lives
   ran out · bought back in · −2 points"). Nine Lives' ladder shows each row's hearts, never a streak's number. Reduced motion: the end.
9. **A16, the bell** (push-events.ts `notifyPoolNight`, at your reveal, the bell only: whoever sees results straight away has the
   results push already): "Pool Party: Ori stayed" / "5 in a row", "Nine Lives: you lost a life" / "Carter went home · 2 left", "Nine
   Lives: your mulligan saved you", "your lives ran out" / "bought back in · −2 points". Nothing on a night with no pick, or on the
   game's last night (its end notice says it). The world's `notices` writes them through the real route.
10. **A17, the lifecycle cards.** Before the start was already folded into the plate (the type round). The finale card: "Pick who wins ·
    your 12 in a row rides on it" (a lives pool: "Pick who wins · 1 life left"); My pick's finale line is "Who wins? Only the winner
    stays in the finale." A lives pool's end is "Last one standing · 1 life left" or "Last one standing: Sam · you were 2nd", never its
    points (the podium's number is its lives). The archived grid's head collision waits for the after frames.
11. **A18, sam behind:** the run chart and lives rows stop at sam's mark (the later columns aren't drawn; no hatch).
12. **W6, A19:** double points said once in words from every stretch the spec names, "Ep 1 and the finale count double" (compile.ts keeps
    `times.all`), never "×2 EP 1". **A20:** Standings races totals below zero (W6's −3 and −6 had bars and no race; the floor at the
    lowest line); a row's move in words for every game ("down 1", never "▼1"); a quiet night "+0 Ep 5" (lane 2's grammar, over the
    shape's "0 points in Ep 5"); the grid's head "Points" for every game (never "Pts"). Left: DUE and SET in the grid's next column (words
    don't fit its 30 px), A19's per-episode why and the finale's mark, A21, A22 (BACKLOG 608).
13. **Noticed, left:** W6's world barely scores (most nights 0: its table's moments aren't the fixture's), so its frames show a flat race.
    A22's split is two sources: My picks' "0.9 an episode" reads the season's stats at the game's table, Castaways' 0.0 the league's own
    events.

Checks: tsc, eslint on the touched files, the unit files (the local round trip in game-spec fails, as before), check-h2h,
check-mini-stages, check-moves-run, check-reveal-wait (pace, airing, steps), the walker's g and h. No long checks yet: they run once at
lane 4's end.

## 2026-12-20 · Lane 4, part 4: W6's rest, W16 Together, "All set" only where a move exists

Built from l4-shape.md A19 to A27 and the main session's "All set" rule, looked at as alex on W6 Pick Two and W16 Together
(.ui-atlas/stories/game-types/l4p4-wip/, l4p4-wip2/, l4p4-w16/, l4p4-w16b/). Commits a730b00d, b3dfa311 and the door's words. Decided in
the session loop, the user's to overturn on lane 4's story:

1. **"All set" only where a move exists and is made** (the main session's rule, 2026-12-20). One read, action-items.js `asksOf`:
   "each" (a lineup, a pick, questions, calls, a card, group slots), "finale" (only the finale's call: Outlast's "Who wins?") or null
   (best ball, Outlast after its draft, Out of a hat). The home read carries it on each of your games (GameRef.asks; cards.ts keeps it
   on the card, absent on an older card: said as before). Home's plate for a show whose games ask nothing this episode says where you
   stand, as the card does ("2nd · 4 points behind Jordan", the game's name under it); the game page's last fallback is "Next: Episode
   6" / "Airs Wed 8:00 PM", never "All set · Nothing to do before Ep 6". Shows and sports alike.
2. **W6's world scores** (BACKLOG 608 (a)): a picks game's build carried no moments (only the lineup's does), so its picks scored 0
   most nights. The world copies the season's moments (Lineup League's, which are the season's accepted results) onto W6 by name,
   and each person's picks lean to who scored that night, from a different place in the list, so the race isn't flat.
3. **A19's rest.** The plays read carries each episode's multiplier (game-plays.ts `times`, the engine's timesFor, the finale's only
   once its results are in). Scores' head says "Double points" (a quiet tag, as the merge's; a played twist's chip wins the place).
   The season grid says **"2×"** under Ep 1's number, with "double points" in its label: "Double" at 11 px is about 36 px, past a 30 px
   column. The finale's mark is **"Finale counts double"** on the card's fact (Tonight's card, the Games row, Home), first: the shape's
   "Double points tonight" is only true on the night, and the final state runs from the episode before. Each number's why ("6 points
   · 3 doubled") is the castaway sheet's existing "Double points this episode" line.
4. **A20's rest: the grid's next column is marks, not caps.** A tick once it's in (a tick means one thing everywhere: done), an open
   ring for your own still to make, a dash for someone else's not in. No "DUE" or "SET" boxes; words don't fit 30 px.
5. **A21, fresh picks on the glance views.** Tonight's card with the next pick open or set: last night as one pair of faces, "Ep 5 ·
   +4", beside the next pick (the pool's shape, A2): the due square "Pick 2 · locks Wed 8:00 PM", or the two faces "Your picks". The
   live read carries a picks game's picks (the "picks" picture, `scored`): each pick's points tonight at your mark, another's sealed
   until the lock. The watch along's row: your two faces with their points; the door: a row a person, both faces, "Jelly +3 · Eric 0",
   the night's sum on the right, the "Early" tag back (points are early, then final); the fold line "You picked Jelly and Eric for Ep
   6"; the nights list "+4 tonight".
6. **A22, one number a castaway**: the two numbers differed because the world's picks game had no moments of its own (Castaways read
   the league's events, My picks the season's stats). With the season's moments in the league, both read the same (Eric 1.7 an
   episode in each), as a real league's do (its events are the season's results). No code change.
7. **W16 Together (A24 to A27).** In game-types-world.js behind `--pairwise`: 3 lives, "Who goes home?" each episode, a night saved
   when one of you is right; nobody right in Ep 3 and Ep 9. **The co-op walk carries each night** (state-logic.js, CoopWalk.nights:
   its question, everyone's answer, right or not, saved or not; a read added beside the lives, nothing scores differently; coop tests
   updated and a case added). **The couch tab** is the rule once ("The couch keeps its lives if one of you is right"), the hearts and
   "2 lives left of 3", then a night a row, newest first: the question, each answer as the person's face with the castaway under it
   (right in full ink, wrong at 45%), and the night's word, "Saved by Riley and Sam" or "Lost a life". **Every glance view**: the chip
   is the couch's hearts; the row "The couch has 2 lives left" over your answer ("Your answer", or "Who goes home? · not answered");
   the door the question with the hearts, then everyone's answer, sealed until the lock ("Answered · shows at the lock"); Tonight's
   card your answer, or the question with its lock while it's due; the bell "Together: the couch kept its lives" / "Saved by Riley and
   you", "Together: the couch lost a life" / "1 life left", at your reveal; the reveal's slide the hearts at 40 px with tonight's one
   emptying, "Saved by Riley and you" or "The couch lost a life". Kept: the tab names ("My answer", "The couch": the shape's "Tonight"
   and "Castaways" tabs weren't needed), the plate's "2 lives left of 3, the couch together", "1 point if you're right" (a right answer
   does score; the end's "right 7 of 9" counts them).
8. **(c), the door's empty pick as the move's button: not built.** The door lives in the watch along, and starting to watch locks your
   pick (live or at your own pace), so your empty square there is never an open move. Your own row now says so ("No pick", "Not
   answered"), never "Not yet"; others keep "Not yet". Tonight's card staying one toggle stands (parts 1 and 2).
9. **Noticed:** W16's people were lowercase ("riley") because the world made the game after real-pictures.js named everyone; it runs
   again after W16 now. This was the cause of the main session's "2 points ahead of jordan" (2026-12-20 ~2:20 PM): a world's names,
   not a glance line lowercasing.

Checks: tsc, eslint on the touched files (lineup-sheet.tsx's Date.now error predates), the unit files with coop.test.js (the local
round trip in game-spec fails, as before), check-moves-run, check-reveal-wait (pace, airing, steps), check-h2h, check-mini-stages, the
walker's g and h. Left for part 5 (BACKLOG 608 (d)): the check, the after frames, the grid, the story, the long checks.

## 2026-12-20 · Lane 4, part 5: the after frames, the check and its batch, the catalog, the story

The after frames on every state as alex, casey and sam (.ui-atlas/stories/game-types/l4-after/; W16 and the tier-3 witnesses at mid
under l4-after-pairwise/; the pre-batch set kept as l4-check/). The check ran on them: Impeccable critique (A 23/40, the detector B as
its own sub-agent: clean for the lane, two older false positives), PFD evaluate (66/100), a cold read. Its batch, decided in the
session loop, the user's to overturn on lane 4's story:

1. **A lives pool's place is the engine's everywhere** (glance.ts, and modules.ts for the Games row): both ranked by lives alone, so sam's Games row said "Tied
   1st with Alex and Riley" where Standings said "Tied 2nd with Riley" (points break a tie on lives). The gap stays in lives.
2. **Two picks, two faces.** The watch along's door draws both of a two-pick night's faces ("Eric and Devin" sat beside Eric alone);
   Every pick draws a counted second pick as a second face and name (its pip was a white bar laid over the first name), its rows
   taller only where a second pick counted.
3. **No empty square in the door** for a sealed or missing pick: the words say it ("Picked · shows at the lock", "No pick"); the
   square read as a picture that failed to load. Tonight's card keeps its due square (A2: it is the move's place).
4. **A watcher's card for a pool on lives shows each player's hearts** in place order (it showed their runs, "5 5 5 3", under "3 lives").
5. **Keys in words under the season's cells:** the run chart ("Pick stayed", "Went home or no pick", "Best run" where a run is
   drawn), the lives rows ("Lives left after each episode", "Mulligan used" where one was), and the grid's next column ("In", "Your
   move", "Not in yet": the cold read took the ring and the dash for one thing). The top square's sample is a small "+4" tile, not a
   box that looked like a checkbox.
6. **A lives plate:** the place on the first line, its hearts and the gap on the second ("Tied 1st with Sam" / hearts "1 life ahead
   of Riley"); the points left the plate (a fourth fact; they stay on Standings' rows, where a buyback's cost is read).
7. **The head says the move while it's due** in every pick game: "Pick 2 for Ep 6" with the due dot on Pick Two (it said "Ep 6 · your
   picks" with no dot, so it read as done), its rule line then only "They score what they do in Ep 6"; a pool with a second pick says
   "Pick 2 who stay in Ep 6", as its Games row does.
8. **One word for a missed pick:** the watch along's row says "counts as a miss", as the dock and the page do (it said "a wrong pick").
9. **Fresh picks' reveal slide is the table's change** ("Still 2nd · 1 point behind Riley"), not a pool's night: episode-view.ts drew
   Pick Two (scored by moments) as "Maggie stayed · 5 in a row". A slide with the night's two faces and their points (as a lineup's
   starters) is BACKLOG 609.
10. **Kept, against the check** (decided before, named on the story): the door's "No pick" for yours beside others' "Not yet" (part
    4: watching locks yours, others may still pick at their own pace); the "Early" tag on fresh picks' door (part 4: points are early,
    then final); the chips' one word of a game's name ("PICK", "NINE": the catalog's chip form); the bell carrying results, not due
    moves (the strip carries those); Tonight's due square.
11. **The shots' board frame** scrolls 150 px above the board (130 left its label under the sticky bar).

Left (BACKLOG 609): an extra on a glance view has no witness (nobody holds a mulligan at mid-season); "0.0 an episode" under every
fresh pick; the Games sheet's five due dots; the lives place slot as a number beside hearts elsewhere; a watcher's points cards in the
night's order beside "Alex leads"; Home's and Tonight's counts of what's due (6 against 5); the lane's hand-typed sizes the detector's
cross-check found (league-page.tsx's lock chip 12px, reveal-slides.tsx's totals 17/19px).

Checks: tsc, eslint on the touched files, the unit files (the local round trip in game-spec fails, as before), check-moves-run,
check-reveal-wait (pace, airing, steps), check-h2h, check-mini-stages, the walker's g and h; then the long checks once (golden, blind,
the rehearsal), the lane's last work.

## 2026-12-20 · Release 1's unit tests: the 21 failures, each intended (release prep, step 1)

On `release-prep` (from `redesign` at f651d90e); the table is docs/design-round/release1-tests.md. Decided in the session loop, the
user's to overturn:

1. **The lanes' read moves are kept and recorded:** head to head's schedule (b8635515, 216 reads) and a pool's streak by nights
   (702bf05a, 38 reads) go into tests/fixtures/scoring-shapes.json with the header naming them; every other read equals origin/master's
   engine, and no production league's totals move (prod-2026-12-20, 78 leagues). The schedule gets a unit case of its own
   (tests/matchups.test.js "your schedule"), since the record was its only check.
2. **The bench's two pool replays take the lanes' reads:** a streak by nights (702bf05a) and a night's lives on its row (721b2648).
3. **The pieces check sets aside a page's main block** (`page.main === "stages"`, modules.ts leadOf) as it already set aside a spec's
   own `by`: "stages" is a main block's name as well as a league type's. modules.ts stays as it is (reading `page.stages` instead
   would change leadOf's input, and its own caller doesn't carry it).
4. **Tests and scripts that load season-decisions.ts name `@db`:** push-events.ts reads hub-standing.ts since lane 2 part 3
   (4def03dc), which reaches db/. The import stays; the three test files and two dev checks were the only loaders without it.
5. **The scoring shapes' `--ref` exports src/lib/sports too** where the ref has it (game-view.ts reads two sports views from there).
6. **The merge with redesign-sports waits for the main session** (the session loop refuses a merge). Worked out without making it:
   two one-hunk UI conflicts (keep both), one test of the sports lane's to change for rule 2 (the patch is in release1-tests.md), the
   record holding and no totals moving.
7. **Left to the user:** a night with one right and one wrong pick still counts toward a pool's best run (right picks first).

Checks: the full suite 3,283 tests, 0 fail (9 skipped, no .env.local); tsc clean but for Next's generated route types, which this
folder never generates; compare-totals on prod-2026-12-20, no league moves (this branch and the would-be merge). No long checks: no
engine code changed.

## 2026-12-20 · Lane 5, part 1: side bets dropped, their points kept (BACKLOG 607)

The user, verbatim: "yes, drop side bets in lane 5" (relayed by the main session, its reasons: a third way to say "predict tonight"
beside Calls and the question games; typing your own prediction is already whole games, Rotating host and Prediction sheet; they blur
how a lineup game is won; "bets" in games not about money). Built, the user's to overturn on lane 5's story:

1. **Nobody posts or calls a new side bet.** The routes answer 410 (bets/route.ts, bets/[betId]/predictions/route.ts): "Side bets have
   ended: you can't post a new one" / "make a new call", each with "Points from earlier ones stay in the totals". Marking a call
   ([predId]) and the AI's settling stay, so a bet posted before the release still settles on the calls already in (it pays only once
   two have called, as ever). The engine (BetLogic, addSideLayers) is untouched: replays and the bench's runtime still play bets, so
   golden reads the same and no total moves.
2. **No game starts with them.** Start a game's Side bets tile, its "With bets" shortcut for a draft (Make it…'s fourth is now In teams)
   and the search words go; every base, typed game, game made again and stage starts with `extras.bets: null` (start-gallery
   noSideBets, called by baseSpec and the server's startFromSpec), whatever the preset carries (Outlast's and Weekly Lineup's did). The
   presets themselves keep BETS: a stored game that leans on its preset keeps counting what its bets paid.
3. **A game that had them keeps them, read-only.** betOn and offBets no longer see extras.bets, so Settings' bets row reads "No bets"
   and No bets never takes their points away. The game page's Side bets row and its sheet go (game-week.tsx's SideBetsRow, BetsBody,
   BetItem, Calls, Settled, PostBet; game-sheets' `bets` level; data.ts's writes). The read is now history
   (week-view.ts sideBetHistory: each episode you've seen whose bets paid, each seat's points, from Seq.betLines, the lines the table
   counts). Where it shows: Scores at that episode, "Side bets +2" under a row (bold in yours, as your why-lines); Your season's row
   "Side bets" (was "Predictions"); the matchup sheet "Side bets in Ep 4: you +2 (in the totals)", only the sides they paid; an
   Outlast's night split "+2 still in · +2 side bets" now from the history, never the rest of the total guessed. Rules: "Side bets have
   ended; any made earlier keep their points." The details row only where a game had them.
4. **Nothing asks you to call one.** The strip's and Your moves' guess (action-items' `prediction` item, game-view's `predictions`,
   the dock's Predictions tab, Tonight's PredictionRow, the hub's "your prediction closes") goes; the bell's "New prediction" push
   (`newBet`) is retired in moments.js (old ones stay in the bell).
5. **Impeccable clarify** on the words: the refusals take the Rules sheet's verb ("have ended") and name the action; the matchup line
   names only sides that scored ("Riley +0" was noise).

Checked: scripts/dev-test/check-side-bets.js (the world's new `--bets`: W1 with two bets settled on Ep 4 and one open on Ep 6; the
410s, nothing written, Ep 4 still +2 for alex and riley in the engine, no row, "Side bets +2" under the rows at Ep 4, no move), 11 of
11; tests/side-bets-dropped.test.js. The explorer's three side-bet situations restated as history (gameplay-situations.test.js,
situations.cjs; story-situations' bet flows removed). Frames: .ui-atlas/stories/game-types/l5-607-before/ and l5-607-after/ (mid,
alex). Noticed, left: the game page's compact bar at 390 runs "LINEUP LEAGUE" together as "LINEUPLEAGUE" when scrolled (BACKLOG 610).
The classic app (components/overview) still draws its side-bets section; its post and guess now meet the 410 (classic is behind the
new app for every real account).


## 2026-12-20 · Lane 5, part 2: the explorer's adapters, the witnesses, the before frames and the round

What lane 5 builds on, made in this part (863ab4c4, adc52583, 692a44c9, c579ecab, b5e5f764 and the shape and docs commit); the build
comes in the parts after it (BACKLOG 612).

1. **The explorer runs every predictions, bets and quiz base** (core-runtime-51; docs/GAMEPLAY-EXPLORER.md "Lane 5's bases";
   tests/gameplay-explorer-lane5.test.js). Of the fourteen bases (Prediction sheet, Season predictions, Boot order, The show's calls,
   Bingo, Betting pool, Parlay, Double or nothing, Split the pot, Confidence picks, Trivia, Match the majority, Objectives, Bingo &
   trivia), eleven ran already; GAMEPLAY-BENCH.md's "gaps" line was the v1 pilot's. Three were blocked: the Betting pool (the
   profile refused a question's `split` and a ticket's `legs` and `pays`: now taken, the engine checks and grades them) and Trivia
   with Bingo & trivia (no fact provider in a generated world: a world with `context.bank` now carries a trivia round after each
   aired episode, runtime-data.cjs triviaRound). Decided: no campaign for these (the unit test pins them); the witnesses play on the
   real routes instead.
2. **The witnesses** (`game-types-world.js --predict`, every state but the draft): W8 Called It (the Prediction sheet, immunity
   only-right, "Who will most of us say goes home?" on the boot answers), W9 Long Game (Season predictions and the boot order, asked
   once), W10 Weekly Calls, W11 Bingo Night, W12 Bank Night (the Betting pool with Split the pot's question rolling over), W13 Sure
   Thing (Confidence picks). Answers are written as the answers route stores them, each checked first by the engine's
   `answerProblem` (one it refuses is printed and left out); calls and bingo go through the server's own writers (calls.ts
   callEpisode, bingo.ts episodeBingo, tickBingo, callBingo) at a clock set to the episode's own time, so the server checks them as
   it would have. Decided: W11's cards are dealt from new-fixture's season bank of eight (the honour system: only a called line
   counts, once two ticks agree), as production deals them, not the moments of a card from before the banks. W19 (Bingo then trivia)
   isn't made: the gallery pass drops it from Start a game and existing games are the only ones left; the explorer runs it.
3. **BACKLOG 611 fixed**: check-mini-stages moved Episode 6 to 8:00 PM ET today (aired only when the check ran in the evening); five
   days back now, ALL PASS. Not a code change.
4. **The before frames** (.ui-atlas/stories/game-types/l5-before/mid-alex/, 43 frames: Home, the Games sheet, Tonight, the board,
   each witness's page and tabs, the watch along, each chip and door). What they showed is in l5-intent.md "What today's frames
   show"; the worst: Long Game's page empty of its own calls, Weekly Calls' "2 calls" above "Nothing open right now", the majority
   question's "It was a tie: it doesn't count either way: it doesn't count", the bank's "1046.7" three times, and no lane 5 game
   saying what happened to your guess on any glance view.
5. **The round**, each step its own sub-agent on the before frames: Intent (design-round/l5-intent.md, B1 to B41, with
   intent:organize, journey and articulate), PFD (l5-pfd.md, solve: P1 to P7), Impeccable shape (l5-shape.md: C1 to C41 in build
   parts 3 to 7: Called It and the sheet; Long Game's season calls; Weekly Calls and bingo on the watch along; the bank and Sure
   Thing; every glance view, the bell and the reveal, BACKLOG 609.1 and 609.4 folded in). Decided, the user's to overturn on lane 5's
   story (l5-shape.md "Named choices"): a yes/no question opens its sheet like the rest (Intent; PFD would answer it in its row: one
   prop); a ranking starts blank (PFD would fill it "for you"); full game names on the watch along's chips (about four show at
   once); bingo ticked on the watch along only (the page's My card a preview and the history); someone behind on Bank Night bets
   from bonus bets only until caught up; several games locking at once is lane 4's choice A again.


## 2026-12-20 · Lane 5, part 3: Called It and the sheet (l5-shape.md C1 to C11)

**The main session decided part 2's six named choices (2026-12-20 ~8:20 PM, .session-loop/notes.md; the user can overturn any):**
a yes/no question is answered in its row with one tap and Undo (only more than two answers open a sheet); a ranking starts filled
with the likely order, nothing saved until you save (part 4, C15, and part 6, C31); chips keep full names, about four visible with a
visible scroll; bingo is ticked on the watch along only; someone behind on Bank Night bets from bonus bets only until caught up, said
where they bet; several games locking at once keep their own moves (lane 4's choice A). They replace l5-shape.md's "built as
Intent's" for A and B.

Built (frames .ui-atlas/stories/game-types/l5p3-wip/ and l5p3-wip2/, mid, alex, sam and casey):
1. **C1, the ask under the name** (glance.ts `askLine`, the glance's `kind`): "4 questions an episode", "2 calls an episode", "Winner,
   final three and boot order, called once", "Rank who goes home, surest first", "A bingo card an episode", "Bet from your bank · 100
   bonus bets an episode"; every other game keeps kindOf's two words. tests/glance.test.js takes the ask for a game of questions.
2. **C2, the game's noun on its tabs** (tabsOf): My answers/Answers, My calls/Calls (asked once or scored by calls), My
   ranking/Rankings (one question of confidence), My bets/Bets, My card/Cards. Bingo's key stays `scores` (only the label is new).
3. **C3, My answers as rows** (questions.tsx `SheetRows`, `rowsFit`; league-page.tsx MineTab): the head "Ep 6 · answer 4 questions"
   with the due dot while any is blank, then the pips, "2 of 4 answered" and the lock on one line (beside the head it wrapped at 390:
   polish), then a row a question (its ask, its payoff, your face or word, or "Answer ›"). Yes/no, over/under and a choice of two are
   the pair in the row (choice A as decided). Every save toasts what it saved with Undo; a failed one "Not saved · Try again". Loading:
   four rows at their height. A game whose sheet isn't plain (a bank, a week's picks, a card, trivia, a ticket, beat the bot, season
   calls, a parlay) keeps its form until its own part. Behind (sam): "1 answered · 3 after Ep 5", the rest "See Ep 5 first".
4. **C4, the picker sheet**: the question and its payoff, the faces four across in the cast's order (answer-controls' `plain`: no tick,
   no stat line; ShowPick's `plain` keeps Pick · Stats with the plates as given). One person, group or choice saves on the tap and
   closes; several names or a number save with the sheet's button.
5. **C5, payoffWords** ("2 points", "2 points · only if you're the only one right", "1 point · match the couch": shortened from the
   shape's "match the couch's most-said boot" so it stays one line at 390; "Pot N points · split between everyone right").
6. **C6, the last episode under the rows** (SheetResultRow, MarkedAnswer): "Ep 5: 2 right · +3 points" (right and wrong counted, a
   void neither: polish, "2 of 2 right" over four answers read wrong), your answers as 32 px faces or words with the Win Green tick
   or the muted cross (the face at 55%), "No points" under a void. On the game page it opens Answers at that episode (league-page's
   `resultsOpenAt`); elsewhere the sheet, as before. The recap row goes for these games (the row is it).
7. **C7, Answers opens on the next episode while it's open** (ResultsTab's `ahead` for answers, NextPicks `said`): who has answered,
   "Answers show at the lock", your "Not yet" opening My answers; the old foot line goes.
8. **C8, one verdict line**: questions.tsx `offReason` says an off verdict's reason once ("A tie · no points"; "It was a tie: it
   doesn't count either way: it doesn't count" is gone) and `verdictLine` an only-right or tie-all question's line; a plain call keeps
   "You called it: Carter went home · +2". **Deviation, the user's to overturn:** the engine's off reasons in game-spec/answers.js keep
   ": it doesn't count either way" (twelve test files, the capabilities fixture and the sports call card read them); the screen
   strips it in one place (offReason), so no recorded read moves.
9. **C9, the couch's tally** under a majority question (SaidBody: "The couch said", each answer's face and count, then "You guessed"):
   the engine's verdict already carried it (playersVerdict's `tally`, of the boot answers), so no read changed.
10. **C10, the grid**: a game of questions has no next column and no boxed "Top that episode"; the episode's top is its figure in
    full ink, the rest muted (game-page-parts.tsx Tile `ink`).
11. **C11, sizes**: questions.tsx's 17, 14.5, 11.5, 22 and 24 px to named roles (9 hand-typed sizes to 4; the 44, 20 and 56 px wait
    for C26 and C41).

Impeccable polish (the frames above): the head's lock moved under it, the last episode's count, the tally's names (44 to 64 px so
"Sharonda" isn't cut), behind's count, the loading rows. Checked: tsc, eslint on the touched files, the unit files (the local round
trip in game-spec fails before and after), scoring-shapes "every read the same".


## 2026-12-20 · Lane 5, part 4: Long Game's season calls (l5-shape.md C12 to C15)

Built (frames .ui-atlas/stories/game-types/l5p4-wip/ and l5p4-wip2/, mid, alex and sam):
1. **C12, My calls** (questions.tsx `SeasonCalls`, league-page.tsx MineTab once the calls have locked): "Your season calls", a row a
   call: the winner's 44 px face and "Sharonda · still in" (or "out Ep 4"), the final three as 40 px faces with "All 3 still in",
   the boot order as its slots (filled ink once that boot has gone, a Win Green foot where yours landed in place) and "5 of 5 in
   place · you said Cristian next"; "Called before Ep 1 · pays at the finale". A busted call greys at 45% with "Out Ep 4". Each
   stands at your mark (GameView.cast's `left`/`out`), so sam's winner is "still in" at Ep 3. Before the lock the calls are the move:
   rowsFit takes a game whose questions are all asked once, the head "Make your 3 season calls" (shot at the lane's end, on the
   before world). The recap row ("Ep 5: 0 points") goes for these games.
2. **C13, no place before a point**: the server hands a game of season calls only your own calls (season-games.ts `view.calls`, yours
   only, never anyone else's before or after the lock); glance.ts `seasonWinnerOf` and the standing "Your winner: Sharonda", goal
   "still in", the plate reading them; modules.ts glanceLead the same for the board and the Games rows (chip "Still in" or "Out"; a
   watcher "Nobody scores till the finale"). **Left (BACKLOG 612):** Standings' "Still in play · up to 18 points" a row a person (a
   read of each seat's live calls' most) and the watcher's "Sharonda and Mike picked to win, 2 each" (everyone's calls in the view).
3. **C14, Calls as one board** (questions.tsx `CallsBoard`, league-page.tsx `CallsTab`), never under an episode: the winner as one
   row across (each person's name over their pick's face: polish, four answers at a glance), the final three a row a person, the boot
   order a grid (positions down, people across, a Win Green disc where one landed, faces out of place dimmed); "Calls show at the
   lock" before it.
4. **C15, the ranking control** (answer-controls.tsx Order): the order so far in words under the faces ("1 Carter · 2 Mike · …").
   **The main session's choice B (filled with the likely order) is not built for the boot order:** before Ep 1 nothing says what's
   likely, and a preset from the cast's order would herd every seat to the same list; it starts blank until there's a basis (W13's,
   mid-season, comes in part 6, C31). The user's to overturn.

Checked: tsc, the unit files (the local round trip fails before and after), scoring-shapes "every read the same", the bench runtime
and lane 5 explorer tests (49 pass).

## 2026-12-20 · Lane 5, part 5: Weekly Calls and bingo on the watch along (l5-shape.md C16 to C24)

Built (frames .ui-atlas/stories/game-types/l5p5-wip/ to l5p5-wip3/, mid, alex):
1. **C16, "Nothing open" only when nothing is** (league-page.tsx `firstOf`): a move of this game's in the show's moves draws nothing
   there (the strip has it); past the first results "Nothing open right now" says only when the next episode airs, never "Every move
   so far has locked · your reveals show how it went" (the main session's item 6, 2026-12-20).
2. **C17, one unit a game**: glance.ts's value `calls` for a game scored by the show's calls ("2nd · 2 right calls behind Jordan"),
   modules.ts `amountOf` unit "calls"; the plate says the place and the gap for calls and lines too (no total: "2nd · 2 lines behind
   Sam"); Standings' graph "Right calls after each episode" and "Lines after each episode".
3. **C18, My calls** (calls.tsx `CallRows`, league-page.tsx MineTab): "Ep 6 · make 2 calls" with the due dot, the pips, "0 of 2 made"
   and the lock; Who goes home? opens its faces (a tap saves and closes), a moment is Yes or No in its row (the main session's choice
   A); each save toasts with Undo. Under them "Ep 5: 1 of 2 right" with the calls wearing their marks (`CallResultLine`, `MarkedCall`),
   opening Calls at Ep 5. The strip over it goes (the rows are the move); the recap row goes for these games.
4. **C19, Calls reads the calls store** (calls.tsx `CallsSaid`, ResultsTab `byCalls`): each call, one verdict line ("Carter Krull
   went home", "It didn't happen") and everyone's answer as a 44 px face or word, marked; the next episode its own page ("3 have called
   it · calls show at the lock").
5. **C20 and C22, the watch along's row** (watch-overview.tsx `CallsTonight`, `CardTonight`; live-games.ts): the live read ranks a
   calls or bingo game by its calls and lines (it ranked them on nothing: every chip "1st", "Tied with Riley and 2 more") and hands
   them a picture `calls` or `card`; the row is "Tonight's calls" with your calls (a face for the boot, the moment in words), each
   marked at your moment (who left tonight, a moment that came up), or "Your card" with the 3 by 3 mini and "2 squares from a line".
6. **C21, bingo's door is the card** (bingo.tsx `BingoDoor`, live-cards.tsx): the card itself in the top; Weekly Calls' door is its
   calls (`CallRows`). Squares by fill alone: a tick and the free square the `chosen` lift (they were yellow and a white block).
   "Call bingo", toast "Called · 1 line", the banner "A line!": no caps BINGO.
7. **C23, My card and Cards** (bingo.tsx `MyCard`, `CardResultLine`, `PersonCard`, BingoNight `cards`): Ep 6's card read-only with
   "Plays on the watch along · Thu 8:00 PM" once, then "Ep 5: 1 line · 4 squares" with its mini; Cards everyone's minis four across,
   lines in Win Green, a face and name and "1 line" under each, "First line: you".
8. **C24, the line held** (couch-hub.ts, push-events.ts `notifyBingoCall`): the feed and the push wait until the reader has seen the
   episode (a card of their own is no longer an exception); "got a line in Ep 5", the push "Bingo: Riley got a line" · "ZT Survivor
   51 · Episode 5". check-bingo-bank.js and check-new-notify.js take the new words and the hold.

**A bug fixed on the way:** every bingo read for a past episode answered 500 ("Cannot access 'FLAGGED_OUT' before initialization":
desk-bingo.ts and bingo.ts import each other and desk-bingo read FLAGGED_OUT at load), so Cards never loaded (the before frame's empty
skeleton). desk-bingo.ts's query is a function now.

Not built here (part 7 or the end): C20's "Answer: Idol found?" lead for a call opened mid-episode (that's the show's own calls, the
Calls chip already does it); C21's line stroke drawn by scaleX and "Counts when two of you tick it"; the door's 40-word cap.

Checked: tsc, eslint on the touched files, the unit files (the local round trip in game-spec fails before and after), scoring-shapes
"every read the same", the explorer lane 5 and bench runtime tests (60 pass).

## 2026-12-20 · Lane 5, part 6: the bank and Sure Thing (l5-shape.md C25 to C32)

Built (frames .ui-atlas/stories/game-types/l5p6-wip/, l5p6-wip2/, mid, alex; sam's My bets and the Ep 5 Bets and Rankings by hand):
1. **C25, whole points**: questions.tsx `n0` and league-page.tsx's bank words (`whole`) say "1,047", never "1046.7".
2. **C26, My bets** (questions.tsx `BankRows`): "Your bank 1,047" and "100 bonus bets for Ep 6 · use by Thu 8:00 PM" (the due dot
   while any are unplaced); Your slip (each bet "Cristian goes home", "100 · wins 200", Remove with Undo; "No bets yet"); the pot; On
   offer (each bet and what it wins, opening its sheet). The four grids, sliders, the 44 px "100" and the bank switch go from the page
   (the old form stays in the sheet opened from elsewhere). **Deviation, the user's to overturn:** "wins what you bet" / "wins twice
   what you bet" and "100 · wins 200", never the shape's "pays 2×" / "pays 100": a bonus bet's stake isn't won back (the review of
   2026-12-12), so the figure is the win.
3. **C27, the bet sheet** (`BetSheet`): the faces (or Yes and No), "Can't decide? Pick two" for a split, the stake as chips 25, 50,
   "All 100" (one connected choice, preset to the bonus bets this bet can take), "Cristian goes home · 100 · wins 200 if right" above
   "Place it", "N more than you have" with the button off; toast "Bet placed · Undo". Shot end to end (alex's Ep 6 bet stays in the
   world: W12's made slip, a witness Intent listed as missing).
4. **C28, the pot**: "The pot" its own row ("Who goes home? · 10 points · split between everyone right"); the "Rollovers" tag goes
   (game-page/model.ts). The rolled-over words ("Pot 20 points · rolled over from Ep 5") wait for a world with a rollover.
5. **C29, a ticket from the slip** (`TicketSheet`): "Put 2 on a ticket" once the slip has its legs, the ticket's stake chips and
   "20 · wins 60 if all 2 hit"; the slip's ticket row "Ticket: Devin or Eric goes home and Jelly or Jenna wins immunity · 20 · all must
   hit · wins 60". **Left:** the Bets tab's ticket as its legs with ✓ ✗ (it still reads "2 on a ticket (20 staked)").
6. **C30, Bets**: each block headed by what happened ("Carter went home", "Is an idol found? No", "Who wins immunity? It didn't
   happen · every stake back"); a row "Carter · 50", a loss covered "· from bonus bets"; the rule sentence after each block and "Bonus
   bets covered" go. The ahead page says "Bets show at the lock" and "Bet placed" (rankings, calls the same by the game's noun).
7. **C31, My ranking** (questions.tsx `RankingRows`, `useLikelyOrder`): "Rank who goes home · surest first", "13 of 13 ranked" and the
   lock, "1st · 18 points · 2nd · 17 points · 3rd · 16 points … if they go home" (the engine's weight is the spec's pick, 18, from the
   top: the shape's 13 was the cast left), the faces **filled with the likely order** (the main session's choice 2: the question's lead
   stat over the season, votes received, most first; "Filled in from the season so far · yours to change"), "Start blank", "Save my
   ranking" (nothing saved until then). Order's own hint hides when plain. The Ep 5 mark shows the boot's face ("Carter, your 1st"),
   never the whole order in a line.
8. **C32, Rankings** (league-page.tsx SaidBody): "Carter went home", a row a person (face 20 and name, a 1-to-N scale, a dot at the
   boot's place, yours ringed, Win Green where it scored, "+18"); a tap toasts that person's order (the shape's sheet with "Points
   left" is left). "Right ✓" goes.

**Behind on Bank Night (choice 5):** the page's bet sheet takes bonus bets only while a bet waits on an episode you haven't seen, and
says so under the head ("Bonus bets only until you've seen Ep 5 · your bank waits"). **Found, not fixed (BACKLOG 612):** the server
still lets a seat behind draw on its bank (sam's plate "Bets placed · 100 of your bank on Ep 6"); the engine's rule is the step's.

Checked: tsc, eslint on the touched files, the unit files (the local round trip in game-spec fails before and after), the explorer
lane 5 and bench runtime tests, scoring-shapes "every read the same". e2e-play.js's bank driver reads `[data-bank-bar]`'s attributes,
which BankRows keeps; its slider steps on the page are gone (BACKLOG 612).

## 2026-12-20 · Lane 5, part 7: every glance view, the bell and the reveal (l5-shape.md C33 to C41)

Built (2cca4076, 8b7b9de0, 39a5cf92 and the bingo push's name; frames .ui-atlas/stories/game-types/l5p7-wip/ (mid, alex: chips,
rows, doors, Tonight), l5p7-wip3/ and l5p7-wip4/ (mid-held-alex: the reveal's beats)):
1. **C33, chips carry the whole name**: `chipWord` goes; the chip's tag is the game's name in `type-caption text-badge`, each chip
   sized to it (72 px at least), the row fading under 24 px once it's wider than the strip (the main session's decision 3). The
   champion plate's narrow column takes the name on two lines (`wrap`).
2. **C34, the row by game**: live-games' picture `sheet` for a game of questions; the row reads its sheet for tonight as its page
   does (`sheetTonight`): W8 your answers (a face for a person, the rest in words) with marks landing at your moment (who left
   tonight, a moment that came up) or the sheet's own; W12 "3 bets open · 170 on the line" and each bet's stake; W13 "Carter went
   home · your 1st" once your moment has the boot, else your top three; W9 "Your winner: Sharonda · still in · you said Cristian
   next" with your winner and final three. **Deviation:** while the sheet's open and nothing of yours is in, the row offers the move
   as the calls' answer button ("Answer 4 questions", "Place your bets", "Rank who goes home"), never "No answers"; once you start
   watching at your own pace it's locked and says "No answers from you for Ep 6".
3. **C35, the door by game** (questions.tsx `SheetDoor`): a sheet a row a question (your answer wearing its mark, everyone's after
   the lock as 20 px faces, the verdict line once it's in); the season calls as My calls has them; a bank's bets tonight with what
   each wins; a ranking's top three. No ladder and no "Early" stamp. W10's and W11's doors were part 5's.
4. **C36, Tonight's card** (board.tsx peopleOf): a game of questions' picture is `SheetNight` (the sheet's marks, four at most; a
   bank's settled bets "Carter +100 · No idol +50 · and 2 more"; season calls' faces, an out one dimmed) and bingo's `CardNight`
   (Ep 5's mini and its lines). **Left (BACKLOG 613):** the opened card's own views (each question's split, everyone's cards and bets);
   it opens to Standings and the episode's plays as every card does.
5. **C37, the move's words** (answers.ts sheetMoveText, glance.ts nowOf): "Answer 4 questions", "Answer 1 more (3 of 4
   answered)" (**deviation**: the shape's "3 of 4 answered" as a title isn't a move; it's the small line), "Rank who goes home",
   "Make your 3 season calls", "Place your bets (100 bonus bets)" (the bonus bets in the small line, never the title). The due push
   reads them ("Called It: answer 4 questions"); the push keeps its brackets (a dot would run into the next game's).
6. **C38, the bell** (push-events.ts `notifyPoolNight` is `notifyGameNight`; answers.ts `sheetNightWords`, tests/game-night-words.test.js):
   at your reveal, a game of questions' night: "Called It: 2 of 2 right / +3 points", "Sure Thing: Carter, your 1st / +18 points",
   "Bank Night: +180 / Bank 1,047", "Long Game: Jenna, your winner, is out" only when one busts. Seen through `notices`. **Left
   (613):** the place in the sheet's line ("· still 1st"), the day-of bonus bets push ("Bank Night: 100 bonus bets · use by 8:00 PM"),
   W10's "2 of 2 right" (Weekly Calls' night is the calls store's), the end lines in the game's own words. **Fixed with it:** bingo's
   line push named the caller by username ("Bingo: zt_nd_sam got a line"); now `personName` (their first name).
7. **C39, the reveal's guesses**: season-episodes' reveal sheet carries `answers` (answers.ts `revealAnswers`: the sheet read at mark
   n); `GameSlide` draws them (56 px face or the answer in words, what it asked, the payoff: "+100", "Only you · +6", "A tie · no
   points"), each mark landing 250 ms apart, then the ladder. **Found and fixed:** the reveal's table for a game scored by calls or
   bingo lines read every seat 0 ("Still tied 1st"): it now reads them before and after the episode (`gameView`'s calls, as the page
   does): Bingo Night "Still 1st · 11", Weekly Calls "Still 2nd". No place before a point on the slide (C13): a game where nobody's
   scored says so, Long Game "Your calls all still in", no ladder of zeros. Whole numbers from 100 with a separator ("1,047").
   **Left (613):** W11's squares lighting and the line drawing, W10's calls turning, W12's bank counting up, bingo's fact in lines
   ("3 points ahead of Riley" says points).
8. **C40, fresh picks' slide** (609.1): episode-view's fresh-picks branch returns the night's picks as a lineup's starters (44 px
   faces, "+2"), the table's change over them.
9. **C41, the reveal's sizes** (609.4's reveal part): `text-headline` (40) and `text-headline-card` (30) in globals.css's scale and
   DESIGN.md's Headline; the fact line `type-body`, the ladder's totals `text-num-row`/`text-num`, the winner's 48/40/34 and 26/30 to
   the two steps; league-page.tsx's Early/Final chip `text-badge`.

**Release 1 (the main session, 2026-12-20):** the bet route holds a seat behind to its bonus bets (answers.ts `bankBehindProblem`,
tests/bank-behind.test.js): "Bonus bets only until you've seen Ep 5: your bank waits", the page's words. Through the route as sam on
W12: 150 refused, 40 placed. The world keeps sam's bets on unseen episodes inside his bonus bets (BACKLOG 612's found item closed).

Checked: tsc, eslint on the touched files (the suppressions pruned), the unit files (the local round trip in game-spec fails before
and after), scoring-shapes "every read the same" against 2cca4076's parent.

## 2026-12-21 · Lane 5, the lane's end: the shot notes, the check and its batch, the catalog, the story

Built (dd42bf4d, 123a3234's line endings alone, and the batch's commit; frames .ui-atlas/stories/game-types/l5-after/ on every state as
alex, casey and sam at mid; the pre-batch set kept as l5-check/). The main session's shot notes, each through Impeccable (polish,
clarify) at 390, decided in the session loop and the user's to overturn on lane 5's story (https://claude.ai/artifact/QxPZYvdQtT4DcGjfizXEkU):

1. **Long Game's Calls grouped by pick** (questions.tsx `CallsBoard`): a row an answer, its faces then who said it ("Sharonda: You,
   Riley · Mike: Jordan, Sam"), yours first then the most said; the same final three said by three people is one row. First names
   whole (the face's column grows to the name; "Shar…" gone).
2. **The boot order** (`BootBoard`, new): "Went home" first, face and first name, the real order so far; each person's column at 28 px;
   a call in place wears a Win Green ring on the face itself (the dot floated between columns). A tap on any face names it and lights
   it in every column with each person's place for it ("Ori · went home 4th · You 4th, Riley 7th"); "Tap a face to see who it is"
   until then. **Deviation from the check** (PFD 6, critique 8: fold the future rows, name every face): kept the whole grid, since
   the data lover's question is where each put everyone; folding is BACKLOG 615.
3. **No place before a point, every surface:** the plate wears your winner's own face beside "still in" (league-page.tsx; "still in"
   beside your face read as you); a watcher's plate says who the couch picked to win ("Mike and Sharonda picked to win · 2 each",
   season-games.ts `view.winners` once the calls have locked); Standings is "Still in play" a row a person, "up to 44 points" (the most
   each one's calls can still score: a pick still standing, a boot slot still in reach), "Points at the finale", no graph or grid of
   zeros (`StillInPlay`); Home's Games row hides the place and says "No points yet" in a points game nobody has scored in (couch-hub.ts);
   the watch along's chip says "Finale" for a game of season calls, "New" for any other points game before a point (live-games.ts).
4. **My calls' boot slots on one row** (a grid sized to the cast; 16 and 17 wrapped alone). The caption printed twice was already
   fixed (014).
5. **"Nothing open right now"** already said only when the next episode airs (part 5); no frame shows the old two lines.
6. **The sports lane's part 27, show side:** a starter's tag on the lineup sheet's grid is quiet (white hairline on the dark plate), so
   Save keeps the one yellow; the sheet's foot ("Saving doesn't lock anything. Airtime does.") goes where its subtitle already says
   when the moves lock (`lockSaid`); "points" for "pts" on every show screen (dock, draft, game sheets, game week, games, moments,
   the page, night, pace plate, watch along, what's on); Settings say "Anyone can join until the draft starts" / "Nobody new after
   the draft: everyone keeps their own team" and "2 optional swaps each time waivers open". The thousands separator is the sports
   lane's (decided).
7. **613.4:** the reveal's table carries its unit (episode-view.ts `RevealTable.unit`): bingo "11 lines ahead of Jordan", Weekly Calls
   right calls.

The check on the after frames: Impeccable critique 26/40 (A), its detector as an isolated agent (B: no anti-patterns; two advisory
`#000` mask stops, false positives; two hand-typed sizes lane 5 added in watch-overview.tsx, now `text-detail` and the parent's size),
PFD evaluate 64/100, a cold read. Its batch:

8. **A bank is whole everywhere:** the page model's values and unit ("Bank", whole with a comma: the list said 1046.7 under the chart's
   1,047), the race's unit, the end card ("You won · Bank 1,952 · 900 ahead of Riley", it said "1951.66 points"), Your season's
   line; a bank's gap is a bare number in every glance ("Alex leads by 380", "380 ahead of Riley").
9. **Bank Night's plate gives the gap**, never the bonus bets My bets' head says a line below ("Ep 6" wrapped alone).
10. **Sure Thing's ranking says "Filled in · not saved yet"** until it's saved (it said "13 of 13 ranked" while nothing was saved:
    the main session's decision 2 keeps the save).
11. **The bell's night in the page's words:** "2 right" while some of the night's questions are waiting or void; "2 of 3 right" only
    where all it asked is settled (tests/game-night-words.test.js).
12. **The finale card for a game that holds nobody** (a sheet, a bank, a ranking) says who's still in; it said "None of yours are
    still in".
13. **One yellow on the watch along:** the door's move is a quiet button (Score it keeps the yellow; the row above offers the move with
    its dot). The cast rail's names use the gap beside their face ("Sharo…" whole).
14. **Kept, against the check:** Sure Thing's grid in the cast's order with rank badges (part 6's control, C15; a rank-ordered list
    with drag is BACKLOG 615); the plate's "Your winner: Sharonda · still in" beside My calls' winner row (the plate is every tab's);
    "100 bonus bets" (the user's own word, 2026-12-11).

Left (BACKLOG 612's rest and 615). Long checks on dd42bf4d plus the batch's working tree: golden.js against dc719db7, 118 games and
14,140 reads every one the same (dropping side bets moved no total; Below Deck 11 and 12 can't start a game in this database, as
before); blind.js --bots on The Challenge 41 (125 games, 124 played through) and Survivor 49 (166, 165), each's one problem tracker
game 35's computer player not answering trivia (BACKLOG 571). scoring-shapes "every read the same" against 483026d3.

## 2026-12-20 · Lane 6 (sports), part 31: Squares at your moment

Impeccable clarify and shape over the Squares row, its chip, its door at the final and its reveal (phone first at 390).

- **The recap holds a week you hide:** the watch along's recap read a week's Pick'em table at one matchup's end; the table counts the
  week's other games, so a seat holding one read "Tied 1st". While any game a table counts is held, the row says only how many wait
  ("1 result hidden", the Games tab's rule), with no badge beside it (game-glance.ts recapStanding, tested).
- **One sentence for Squares:** the board's lead moved to squares-view.ts squaresLead (pure, tested), read by the board and by the
  watch along's row at your moment ("On your square · 4–7"; "Riley won 3 points · none for you" at the final; "Your 22 squares"
  behind live, as the board holds). Decided: the chips compare games, so Squares' chip keeps the place, but for one fact worth the
  glance: "Yours", green, while the score is on your square.
- **A finished game stays in the watch along:** a game over as far as you've seen leaves the running read (it's the archive's), so at
  the final every chip read "–" and the row "Nothing scored yet". Such a game is now read alone, as its page reads it (data.ts
  useGameViews). The recap lists your games from the matchup (the sports list of yours carries only games with a pick: Squares and
  Pick a few were missing), and a game's door at the final opens its row there (data-sport-card); Squares' row opens to its board.
- **Squares' reveal at the final** is the page lifted in place, its lead first (riley, show-squaresBK): marked B on that frame, as
  part 30 marked the slate's. The reveal while a game is on stays M.

Grid: squares wa mid/final B, door final B, reveal final B. Story: https://claude.ai/artifact/5tBxQG1qebtbb7va5vNcgT.
Checks: tsc, eslint (style baseline) on touched files, the sports unit set 1,018 pass, 0 fail, 1 skip (sports-hold's database case).
No long checks: no scoring, rulebook or result read changed (squaresLead is the board's words moved, not the pays).

## 2026-12-21 · Lane 6 (sports), part 32: reveals that land, and Squares at your own moment

Impeccable shape (the reveal) and clarify (the words), phone first at 390; the main session's bug 3 and bug 2 ahead of the grid.

- **What Show the score lands on, a one-game game at its final:** the page lifted in place (never a blank page between the tap and
  the result), your picks first (Pick a few's ticked or faded; a draft's team as faces with their points), then one line: what they
  did, then the lead (game-glance.ts oneGameFinal). The standings stay at a sport's one-game final (the shows' "the card says how it
  ended" kept for shows): the table reordering is the lead moving.
- **A tie said once:** "Top: you and Alex" beside "Tied 1st"; everyone level "All 3 tied", no badge.
- **Squares behind live pays at your moment** (bug 3): the board's pays' rule is nobody's spoiler, so it rides the view
  (CARDS_FORMAT 20) and the phone pays the board with the engine's own rule over the quarters your clock has passed. Which side runs
  down the board is no spoiler either (taken from the game as it stands when a seat's copy has no score).
- **Bug 2 needs no code here:** every input of the shield's rule is the account's (the setting, sports_shown, places, recordings,
  windows); the per-phone 36-hour "seen" hold was master's and 861bc11d ended it.

Checks: tsc, eslint (style baseline) on touched files, the sports unit set 1,007 pass, 0 fail, 1 skip; scoring-shapes every read the
same. No long checks: no scoring, rulebook or result read changed.

## 2026-12-21 · Busy buttons (the redesign lane, session 45; BACKLOG 616 what's left)

The user, 2026-12-20, 10:05 PM: "an action button should indicate that it's been pressed and we are in a "loading" state,
additionally more button taps are blocked while we have submitted." The main session put it before the gallery pass. The shape is
busy-buttons-shape.md (Intent, PFD and Impeccable in one note; no human at the keyboard, so its assumptions are marked there).
Decided here (the user can overturn any):
1. **One look for every wait: Reveal's band**, drawn in the button's own ink (`currentColor`), so it reads on the yellow, the bone
   and the outline. The button keeps its colour and width; a held button never takes the disabled grey (it read as refused).
2. **A 150 ms grace** before the band (in CSS, on the band's fade-in); the press shows at once and is held until it settles.
3. **The page is held, not dimmed.** No overlay or dim (PFD: it pulls the eye from the locus and reads as an error); taps, Enter,
   Space, Escape and Back do nothing (Back's popstate stopped in the capture phase and the entry stepped forward, as phone-back.tsx
   does for its floor); scrolling stays free.
4. **A blocked tap pings the busy button** (a ring out from it): never "nothing happens".
5. **A failure keeps the sheet and the choice;** the toast says why, above the button (an action button is the toast's floor: the
   check found the old toast covering Place it, so the retry tapped the toast).
6. **20 seconds with no answer** lets go and says "No answer yet · check your connection. It may still have saved."
7. **One-tap picks stay optimistic** with Undo; Show the score isn't held (it may ask first and wait on the answer).
8. **Place it now waits for the bet** before closing its sheet (it closed at once and a failure lost the bet).
9. **The ratchet is a lint rule** (`design-system/waited-write`) in the size ratchet's baseline: a tap whose handler awaits,
   fetches, chains `.then` or fires `void write(…)`, and a hand-made busy flag. 386 at the start, 379 left.
Check: scripts/dev-test/check-busy-buttons.js (lineup, bet) all pass; 11 lines fail on b9e2df61. Reveal's wait stays
check-reveal-wait.js's (it now reads the shared band). No long checks: nothing scores differently.

## 2026-12-21 · The gallery pass and short games, parts 1 and 2 (the redesign lane, session 46; BACKLOG 614, 617 what's left)

The seed: .session-loop/inputs/seed-gallery.md (the user took every verdict, 2026-12-20: "take them all"; short games: "yes, add
short games to that step"). The shape: gallery-pass-shape.md (Intent, PFD and Impeccable in one note; no human at the keyboard, so
its assumptions are marked there). Decided here (the user can overturn any):
1. **Fourteen tiles in three groups, no chips** on a show's first view: Pick a team (Fantasy league, Head-to-head league, Outlast,
   Best ball, Salary cap, Out of a hat), Each episode (Survival pool, Prediction sheet, Confidence picks, Betting pool, Rotating
   host), Other ways to play (Season predictions, Together vs the show, Secret Traitors, then Your own). By how often each is
   played; the data lives in start-gallery/menu.js (TILE_GROUPS, FOLDS, MOVED), every base placed once (a unit case says so).
   Saved games show as a fourth group when there are any. Sports keep their chips (they go by length already).
2. **How long up front**, a segment between Say it and the tiles, preset by where the season is: the whole run while more than four
   are left ("Whole season" before the second episode, else "To the finale"), "Last N" from four to two, the finale alone (said, no
   control) in finale week; "Next 3" only while it differs. Every tile opens on it; a tile that can't run on it is dashed, "Needs
   more episodes", and opens on its own length. The game's own How long gained "The next 3". A door that asked for the next episode
   (Tonight's quick start) opens on it.
3. **Ways to play it**: a tile's options as a radio list at the top of its screen (its own first; four, then "N more"); a tap swaps the
   game for that recipe on the same run, with Undo ("Knockouts: the game is Guillotine now"). The recipe keeps its own name. Options
   that don't play here are left out. Each option's name in its tile is FOLDS' (Guillotine is "Knockouts" in Fantasy league;
   Auction is "An auction draft").
4. **Find a game by name** (the old Every kind of game) lists the fourteen; its search finds the options too, each saying its tile
   ("Knockouts · in Fantasy league") and opening as itself.
5. **Call the finale early is a question's `early: N`** (asked once, closing at the finale): it locks as the episode N before the
   finale starts (AnswerLogic.closesAt, never before the game's first), and the finale still settles it. Not a new `closes` value,
   so everything that reads a finale call (its settling, Worth more early, opens late) carries on; with `opens`, its last must be
   more than N. Its words: "Before the last three episodes: Who wins?", "Change your answers until the last three episodes start".
   Start a game: a change in Twists (Call the finale early, a stepper 1 to 10, 2 by default) and a recipe folded into Season
   predictions (winner and final three, early 2).
6. **A finale call's lock is said in every rule:** "Change your answers until the finale starts" (it said "until it starts" for
   Seal your winner, which stays open past the start). Recorded reads unchanged (scoring-shapes --diff: every read the same).
7. **The late-season nudge** sits under Tonight's up-next card with two to four episodes left: "Short games · 3 episodes left. A
   game for the final stretch? · Anyone who joins starts even", three starters (Call the finale early with its lock episode, a
   Survival pool on the last N, the next episode's Prediction sheet), each opening Start a game on its game; "Not now" puts it away
   for the season on that device. Quiet: no yellow (the strip's).
Checks: the unit files (create-menu, gallery-howlong, question-early, question-opens, sports-through-playoffs), tsc, eslint on the
touched files; check-start-a-game.js --browser passes through the gallery and the sheet's Start (its first view and How long steps
rewritten for the tiles), then fails on the base screen's own moments and stretch line, which it expected open before this pass
(BACKLOG 617). Frames: scripts/dev-test/gallery-pass-shots.js (first, howlong, ways, find, nudge, callearly).

## 2026-12-21 · The gallery pass, part 3: the watch along's Bingo, Sips and Title quote (the redesign lane, session 47; BACKLOG 617)

What existed: every episode already deals a bingo card to anyone who opens it (step 12; no game needed), a called line tells the couch
(held until they've seen it, lane 5 C24) and "Tell the couch" posts "Bingo! 1 line on ..." to its chat. Live calls was never built
(the base's A15); the watch along's Calls chip is the show's calls. Decided here (the session loop; the user can overturn any):
1. **A Bingo chip for everyone watching** (watch-overview.tsx `BingoChip`, watch-along.tsx): pinned last in Yours, after Calls,
   whenever the episode has squares and no Bingo Night game of yours already carries the card on its chip. Its tag over the card as a
   mini (your lines once you have one); chosen, its row is "Your bingo card" with the mini and "1 square from a line", the whole row
   one tap to the card. Alone (no games, no calls) it's the whole row. The watch along deals the card as it opens.
2. **Sips** (bingo.tsx `useSips`, the card's "Play it as Sips" switch): the same card, a sip when a square happens, no lines and no
   Call bingo while it's on. Off by default; kept on this phone only and never sent, so nobody sees anyone's count and nothing can be
   compared (seed: "no contest for who drank most"). Its words: "A sip when a square happens · any drink, never shots · only you see
   your sips". The chip says "Sips" and your count. (A: per phone rather than a server setting: it's private by design.)
3. **Title quote is a watch along call** (show-calls.ts form `quote`, offered after the wins and leaves): "Who says the title
   quote?", of the cast, settled by research's episode fact (episode-facts.js titleQuote; server show-calls.ts `researchOf`): who said
   it, someone outside the cast by name, none said (not shown). Offered only where the show's research answers it reliably
   (factProblem, the same bar a game a fact settles uses). Never scored live. Unit case in tests/show-calls.test.js.
4. **Your bingos on your profile** (couch-hub.ts `you.bingos`, profile.tsx): "Bingo: 4 lines called · On every show's card, from the
   watch along", every line you've called on any show, shown once there's one.
5. **Shot hygiene** (the main session's note 6): browser.js hides Next's dev indicator in every document a shooter's context opens
   (a style added to the first page alone was lost on the next navigation, which is why it showed).
Frames: gallery-pass-shots.js `bingo` (sam watching Ep 4 along: bingo-chip, bingo-card, sips-card, sips-chip, profile-bingos), in
.ui-atlas/stories/gallery/p3/. Not shot: Title quote's offer (the zt show has no measured title-quote research; the unit case holds it).

## 2026-12-21 · The gallery pass, part 4 and the step's end: Trivia on Tonight, the check and its batch (the redesign lane, session 48; BACKLOG 617, 618)

The shape: gallery-pass-shape.md "Part 4" (Intent, PFD, Impeccable; no human at the keyboard, assumptions marked there). Decided here
(the session loop; the user can overturn any):
1. **Trivia is always on, in Tonight's one row** (night.tsx EpisodeExtras, never a second row): it shows whenever the round has
   questions or there's a round to read back, in You last watched (so only once you've watched an episode). Titled by what it holds
   ("Trivia", "Bingo", "Bingo and trivia"); Play is an outline button beside the toggle until you've played this week's; a row with
   nothing to open is one tap to the round.
2. **Last round's answers, read back without storing a round** (A: no migration): a researched question by its id in
   trivia_questions (one pulled since as wrong is left out), a facts' one from its id against today's facts through your mark
   (trivia.ts `readBack`, `pastAnswers`; a mark only moves forward, so the answer is the one it was graded on). The server's
   TriviaRound gains `last` (the right answers, yours, the couch who got each, their scores) and `tally` (right answers this
   season, the round's own season, you and the couch, most first). Unit cases in tests/trivia.test.js.
3. **The opened row:** This week's answers once played, then last week's ("Ep 5's answers" for a researched batch), listing only
   what this week didn't ask again (a season still airing can ask who left first each week), then "<Season> so far". The right
   answer bold with its face, ✓ when it was yours, else "Not your answer: you said Di" (never red: a quiz, not a failure); the
   couch's faces after a ✓. The sheet's score is in ink, not yellow, and says the season ("This season: you 3 of 6 right · Riley
   leads with 5", or level with someone at the top).
4. **The step's check** (Impeccable critique on the frames; PFD evaluate 66/100; a cold read), with the main session's six notes:
   - One name end to end: an option names its game (menu.js `wayName`: "Knockouts", "Auction draft"), in Ways to play it and in
     Find a game by name; the toast only carries Undo ("Knockouts chosen"). Option names that wouldn't stand as a game's were
     renamed: Team battle, Two shows, Reverse draft, One moment only, Bounties, Last one standing, No repeats, Picks for points,
     Weekly goals, Head-to-head picks, Solo predictions, Seal your winner, Weekly bets.
   - Every tile has one plain whole line (menu.js `TILE_LINES`: "Set a lineup each week", "No lineups to set"), and the first view
     shows no count chips ("5 each ▾ · 3 play ▾" live in the tile's screen).
   - Question sheets on a tile are drawn (a "?" and a rule a row), never quoted and cut.
   - Tiles in a row are one height; a group's odd last tile spans its row, drawn sideways (Rotating host).
   - The first view keeps every tile visible (the main session's open question): a newcomer picks by recognising a game they can
     see, and the group names don't say what's inside; a list of groups would add a tap for everyone.
   - How long's one-episode choice says "Just Ep 6", never a bare episode.
   - Call the finale early whose lock would be the game's first (fewer left than N + 1) is made as a call before it starts
     (bold-sheet's gameFor, model.ts `earlyFits`): "Everyone answers two questions before it starts" (BACKLOG 617).
5. **Shot hygiene:** gallery-pass-shots.js names the zt people ("Riley", not zt_nd_riley) after each bring-up; its new `trivia`
   frame files last week's plays from this week's own question ids.
Left (BACKLOG 618): the PFD findings outside this step's code, and check-start-a-game.js's steps past Who's playing.
## 2026-12-21 · Lane 6 (sports), part 33: your games and the bell at your own moment

Impeccable clarify (the row's and chip's words) and harden (the states behind live), phone first at 390; the main session's bug 3.

- **Behind live, the watch along says what live said at your moment.** A game of picks: its table with this game's points out until
  your clock reaches the final, you in it. Where live itself says "–" (nothing counted: a week before its last final), so does your
  moment: the same truth, never "Table hidden".
- **A one-game game has a place mid-game, live too:** "if it ended now", from everyone's picks (a pick's side ahead; Pick a few's
  picks among the stat's leaders). The week keeps the engine's count (a provisional week would mix one game's lead with the rest).
- **A team game behind live has no place** (its points at your moment aren't on the phone): the chip says how many of yours are on it,
  the row their stat lines at your moment, the door when the points show. A number we can't read honestly is left out, not guessed.
- **The bell waits for your clock.** A final is held for a seer behind on their own clock and told once the clock passes it (final_at
  stands for the end: an upper bound; the app shows the game as your clock reaches the end, sooner).
- **A right pick never says 0** where the line read here missed what the verdict counted: the tick alone.

## 2026-12-21 · Lane 6 (sports), part 34: bug 3 finished, the week and the bell at your moment

Impeccable critique of the frames (sam on a delay at Q3 8:42, riley's bell), phone first at 390; the main session's order. Story: https://claude.ai/artifact/FrWC6iJs5oaLUE9wqgq2Fq.

- **A pay told to its winner alone waits for their clock, silently.** A held line to the winner would itself say they'd won, so a
  winner behind on their own clock gets no push and no line until their clock reaches the period's end; then the pay, new. The badge
  waits too. The end is the next period's first play (when the watch along counts the period over), else when it was settled.
- **The week counts as it goes, the slate page's way:** the finals you've seen and this game at your moment, one point a right pick
  (by confidence where it ranks). A held final counts for nobody till you show it. Once the engine has counted the week, its count
  stands and only this game moves with your moment. This replaces part 33's "the week keeps the engine's count" (the main session's
  order: a place mid-week, live too).
- **A pick's number is the provider's person's:** Pick a few's picks read their line by the person the provider names, never a
  silent 0 for a player who has 45 yards.
- **Left as it is:** a chip's ordinal beside a row that says the place is shared ("3rd" over "Tied with Alex"): one fix for the
  shared lead words, with the main session's "Tied 1st with Alex".

Checks: tsc, eslint (style baseline) on touched files, the sports unit set (my list) 1,009 pass, 1 skip (1,005 at e1576eeb + 4 cases).
No long checks: no scoring, rulebook or engine-scored results read changed.

## 2026-12-22 · Lane 7, part 21: a sport's auction (the redesign lane, session 71; BACKLOG 622)

Part 18's order, 5. Intent l7-p18-sheet-intent.md and PFD l7-p18-sheet-pfd.md (part 18's), Impeccable shape l7-p21-sheet-shape.md (B1 to B29); the check l7-p21-critique.md (27/40), l7-p21-pfd-eval.md (72),
l7-p21-cold-read.md, one batch after it. Story https://claude.ai/artifact/S1xvDVi4BRK64Sp4pFVPeM.

**The engine goes by position for a sport** (state-logic.js AuctionLogic, lib/game/auction-team.js; tests/auction-team.test.js, 13 cases over the NFL, NBA, MLB and NHL). A show's auction settles as it did: golden.
- **A bid is for a place on the team.** You win one player a place, so a lower bid at the same place is that one's backup, and a sheet costs its highest bid at each place. **Decided here,** over the intent: with the
  show's rule (backups under your lowest bid) losing three stars left $150 unspent, since a fifteen-player sheet's lowest bid is $1. A bid's optional `place` goes with it to the server; none means the show's rule.
- **A bid that would leave a position nobody could fill any more is passed over** (SlotLogic.draftKeeps' rule for one player), so fifteen receivers can't happen.
- **What no bid won is filled for the lineup first, then the bench,** best first by what each player adds over the best at the position nobody would start; the bench by the places a position starts in, so it isn't
  six quarterbacks. The rounds go back and forth. The order's still drawn.
- **Computer players bid a whole legal team** at those prices, each turned by its own chance.
- **How often a position plays counts** (playsOf): 20 points a game for a pitcher who starts one day in five isn't five hitters. castValues carries it, so computer players' drafts in baseball and hockey change too.
- **A place that takes a group ("Util", "G", "P") works before a season has a game linked** (server/sports/position-groups.ts): the groups came with the games' stamp, so a preseason draft had places nobody could fill.
  castValues finds its league from the season too. CARDS_FORMAT 34.

**The sheet** (new/show/auction-sport.tsx)
- **Players and Your bids, one tap apart.** The row of places is both what's still needed and the filter; a price is the button; Your bids is the lineup with a backup under whoever it's behind.
- **A price is what a player adds here,** with this many people and this money. "Your most" where the money left can't reach it. No numbers (hidden scores, ESPN not answering): an even share, and it says so.
- **Fill it for me** bids at every place left with all the money, on players it can pay for, with backups. Two people who both ask go for different stars.
- **The opening tells ten,** then the teams, which say how many of your bids won, who was given and what went unused. A show's auction says that line too.

**It's on in Start a game for the NFL, NBA, MLB and NHL,** as its tile and as a way to draft a team by position. Soccer's tile waits (sports.json `held`); typed or sent, any sport's plays (schema.js SPORT_WAITS).

**Also:** a full-width button is at least 52 px and grows with its words (ui/parts.tsx), so a phone's larger text isn't cut.

**Tools.** `check-auction-sport.js` (a whole one through the app: `--people`, `--league`, `--nonumbers`), `draft-fixture.js up --sport --auction [--league=]`, `draft-rooms-shots.js --only=bids`.

## 2026-12-22 · Lane 7, part 20: twelve people outside a game (the redesign lane, session 70; BACKLOG 622)

The main session's order (10:16 AM's 4), with two of its own while it ran: a guillotine's cut, and a season call's secret. Intent l7-p20-twelve-intent.md (intent:organize), PFD
l7-p20-twelve-pfd.md (solve), Impeccable shape l7-p20-twelve-shape.md; the rule is T10 to T16 in l7-p18-twelve-shape.md, so there is one rule; the check l7-p20-critique.md (26/40),
l7-p20-pfd-eval.md (69), l7-p20-cold-read.md, one batch after it. Story https://claude.ai/artifact/1r6qAoSBPsc5xKoPhLn6mx.

**Tonight, the couch's chat and a planned night** (tonight/words.ts couchWords, tonight/strip.tsx, people-named.ts facesShown; tests/tonight-a2-words.test.js, people-named.test.js)
- **A person stands in one place.** Past four on an episode, three faces and "+3". The hint for someone further along lay over the people standing there, at four as well as at twelve; it's drawn only where nobody
  stands, and the line under the strip has them either way.
- **Under the strip, three lines and one more:** whoever is watching now first, then the nearest to you, then "3 more further back". At six places the move that's due had left the first view.
- **Three names, then two and how many more, and "Everyone is with you on 5"** in the couch's words, the chat's "revealed Ep 5", who's on it now and a planned night. It was up to eleven.
- **A planned night's sheet** keeps its button at the foot past six people; it was under twelve rows.
- **What held:** where everyone is (a row each), the chat, the GIFs, the watch along's own chat, the turn order's list, the auction's opening.

**The draft rooms** (src/new/show/draft-people.tsx; past five people, five and under as they were)
- **A waiting room lists whoever isn't in.** Not in yourself, it's a count ("6 of 12 are in"); once you are, "Still picking" and a face and a name each. It was twelve faces of one weight, four of them off the edge.
- **The board turns on its side:** a row a person, whole names, their picks across; past what fits, the rounds go sideways under names that stay (a football draft's fifteen). A finished draft, everyone's teams after
  a secret draft and an auction's are the same rows, with yours large and first.
- **Twelve teams are all in by two seconds.** They turned over one by one for eleven.
- **Doing it for someone is one button and a list** past three people away.
- "×3" (on three teams) was a yellow tag on nearly every photo, and read as three times the points. It's "On 3 teams", quiet, at every size, on the large cards only.
- **From the check, in one batch:** an outline on the board is yellow only on your own turn; from Picks or Queue the bar takes you to who's free; twelve teams keep "Set your lineup" at the foot; a price won on a tie
  says "tie · $36"; a draw says "Draw the teams", never "Nobody can pick until you do"; a planned night says "You're in · it opens Wed 8 PM" until it can be opened (it offered a button that led to one that
  couldn't start), and how many are in; past six people everyone keeps their own colour, since two share one whatever's done.
- A game whose names come out of a hat said "None of yours still in" before the draw. It says nothing until there's a team.

**A game's colour is one colour** (src/new/ui/game-mark.ts). It was worked out over the games still going, so one that ended moved another's; the strip, the dock, the draft's tabs and a player's sheet used the
kind's colour instead. One function now, over every game of the couch's on the show. Your profile and Backstage's lists still use the kind's.

**A guillotine says who the next cut takes, by what the engine cuts by** (KnockoutLogic.standing; src/lib/game/cut-stand.ts; tests/cut-stand.test.js; 37dc34d6f; found by the Games build)
- A cut every n episodes takes the lowest over the points since the last one. Every view said the season's gap. All of them read one thing now: "At risk · 3 points from safe · cut after Ep 6", "level since Ep 4".
- **Right after a cut nobody is at risk or safe:** the points the next one goes by haven't been played. "Lowest in Ep 6 is cut."
- The line in the standings is drawn only where the ones going are its bottom; the season's leader can be the one, and then their row says "At risk".

**Who the couch picked to win is counted only once that call has locked** (src/lib/game/season-picks.ts; tests/season-picks.test.js; e1bf839dc; found by the Games build)
- The count came with the first result, but "Seal your winner" can change its pick until the finale, so on a small couch it said who picked whom weeks early.

CARDS_FORMAT 33 (32 the cut, 33 the count). No score or place moves: scoring-shapes says every read the same.

**Tools.** `couch-night.js` (a couch that talks: where each is, its chat, GIFs, who's on it now, a planned night, an episode just out) over `game-types-world.js up … --people=N`; `draft-rooms-shots.js --people=N` (every
draft room at every moment); game-types-shots.js views `where`, `gifs`, `chat`, `plan`, `together`, `wastart`. More people wear a fixed face, so a before and an after show the same twelve.

## 2026-12-22 · Lane 7, part 19: three that are how a game works, and one person in a game (the redesign lane, session 69; BACKLOG 622)

The main session's order (10:16 AM). Intent l7-p19-alone-intent.md (intent:wireframe), PFD l7-p19-alone-pfd.md (solve), Impeccable shape l7-p19-alone-shape.md; the check l7-p19-critique.md (27/40),
l7-p19-pfd-eval.md (66), l7-p19-cold-read.md, one batch after it. Story https://claude.ai/artifact/B4AS26wXEr64R8HzbJECZ1.

**The top scorer's twist is a move** (action-items.js twistItems; tests/twist-due.test.js; scripts/dev-test/check-due-now.js)
- It's due for its chooser on the strip, Home, the Games row and the card, by when it closes, and gone once chosen. It opens in a sheet over the screen they're on, as a step of the moves run
  (twist-sheet.tsx). The state never holds the choice, so the server hands its rows to the moves (twists.ts twistRows); a game with no twist costs no query.
- **Nobody behind hears it:** whose it is says who scored most, so it waits until they've watched that episode, on every view and in the reminder. The reminder goes a day and two hours before the twist
  closes, not before the episode airs, which is hours later.
- **It says why it's theirs, by the game's rule** ("You scored least in Ep 8", "You lead after Ep 8"), and "You tied for most in Ep 5, ahead overall" where the standings chose between two: the page said
  "scored most" for every rule.

**A draft its set time opens tells its people** (state-logic.js DraftLogic.openByTime; draft-pushes.js; tests/draft-open.test.js)
- The first read after its time opens it under the game's lock and tells them once (league-read.ts); the hourly job does where nobody has looked (db/reminders.js openDrafts). Both use one set of words,
  and so does Start.
- **Everyone in a turn-based draft hears,** not only whoever is up: "Couch Cup: the draft has started / Riley picks first · you're 3rd". Before, Start told one person.
- A draft whose time passed more than a day ago opens without a word. A draw tells nobody it opened: it deals itself, and "Couch Cup is drafted" follows.

**Two level share the place, or it says what split them** (src/lib/game/level-split.ts; tests/level-split.test.js)
- The engine already shared the place where nothing split them. Where its ranking did (points, the seed, an Outlast's best castaway), every view now says so in a few words, on the row above: "Ahead of Sam
  on points", "Eric lasted longer". Yours beside a name: "Behind Riley on points". No place or total moved (scoring-shapes: 50 reads gain the field).
- The page's plate said "1st" and a gap to the wrong person for someone 2nd and level with the leader. It says the card's line.
- On the card, a head to head's playoffs say how far each went ("lost the final"), since that orders the rows.

**One person in a game** (src/lib/game/alone.ts, src/new/show/alone-season.tsx, night-bars.tsx; tests/alone.test.js): your nights stand where your rivals stood.
- **No place, no win, no night's best against nobody,** on any view. The number is where the place was ("25 points", "5 in a row", "$115"), then one yardstick the game already holds: a share of possible points,
  how many of yours are still in, up or down on the bank, the finish. Where it holds none, your best night.
- **Standings is My season:** the number, the best night, a bar a night, and for a draft where each of yours ranks among everyone on the show. The reveal's slide ends on the same bars.
- **"Your best night yet" is said only when it is,** from the second night on. The season's end is its number: nobody wins against nobody.
- The couch's own game, with one of you, says "you": it said "Final · You won" on its page over "You lost" on its card, since a table of one is always 1st.
- **Decided here:** lost points and falling prices are grey bars, not red (DESIGN.md keeps red for who leaves and what's live); the best night is green only while it stands out (up to a third of the nights).
- **What one person can't play** is the engine's to say (Start a game's own rule), and isn't drawn: head to head, weeks won, knockouts, teams, secret roles, a rotating host, the majority's question.

**Light mode, 320 px, 200% text** (the Games tab's cards and the game page, four people and one)
- Light: a game's name stood dark on its dark picture, and your own number on a race graph was white on white. Both fixed (the graph is shared with sports: `--race-you`, white in Night as before).
- 320 px: on Scores the faces lay over the names; they drop under them. Names on My team wrap, never cut. The tabs scroll when they don't fit.
- 200% text: the place ran under the face on a card, and "Ep 9 · your lineup" stood a word a line. Both fixed. The cards held in light and at 320 otherwise.

**Found by the Play design on a real Guillotine:** someone cut weeks ago had "the night's best". Nobody out before an episode has a night in it now (glance.ts goneBefore), on the card, Scores and the awards. The
live site has the same line; it can wait for the release, since no points or places are wrong.

## 2026-12-22 · Lane 7, part 18: one truth for a game's end, and twelve people in a game (the redesign lane, session 68; BACKLOG 622)

The main session's order (9:15 AM, then 10:16 AM): bingo's end said on two sentences, then twelve people as one rule. The sports auction, first in the hand-off, moves to a part of its
own, after four more on the show side; its structure and its perception work are written already (l7-p18-sheet-intent.md, l7-p18-sheet-pfd.md). Impeccable shape and harden for twelve
(l7-p18-twelve-shape.md), on every witness game shot with twelve seats before anything was changed. Story
https://claude.ai/artifact/Nfb9W3KcE1XYqkNVutmbCm.

**A game's end, one rule for six places** (src/lib/game/still-to-watch.ts; src/lib/server/still-to-watch.ts reads who has watched; tests/still-to-watch.test.js)
- **Whose watching could still move it** is worked out once, from the game: everyone still in it at your own pace, a late joiner catching up, everyone in Bingo; nobody in a game whose episodes lock
  for everyone, nor in a sport's. The page and its card (GameView.waitingOn), the reveal's last night, Home and the Games row (GameStanding.open, kept on the card: CARDS_FORMAT 30) and the bell
  all ask it. Each had its own before.
- **Bingo's end** says "You lead · Sam still has to watch" everywhere; the page adds the episodes ("still to watch: Sam Ep 12 and 13, Dana Ep 13"). "Still to play" is "still to watch" in
  every game: it's what they have to do. The reveal's last slide says where the night left you ("Still 1st"), and nobody is crowned after it, until the last of you has watched.
- **Three more ended on two sentences.** A pool on lives where several lasted: the Games tab's card said "Won · You, Theo, Priya and Maximilian lasted the season" where the page had two of them
  tied and two 3rd; the places win ("You and Theo lasted the season with the most points"). A late joiner still catching up: the bell waited, the page crowned someone. A sport's lineup game
  at its own pace: Home waited on someone who could no longer change it.
- **Someone who doesn't share where they are** is counted and never named on bingo's page too, as Home does.

**Twelve people, one rule** (l7-p18-twelve-shape.md T1 to T9; src/lib/game/people-named.ts, tests/people-named.test.js)
- **In a sentence, three are named, then the first two and how many more, and all of them is "everyone".** You're first. It was up to twelve names, on the reveal's slides, the page's awards, plates,
  ties, the bell. A couch team of four or more is "Your team" or "Jordan's team".
- **A glance's list is six rows and you're on it:** the first three, whoever is just above you, you, just below, and "and 6 more". "You finished 7th" stood over six other people.
- **Who chose the same,** past three, gets a line of its own under the choice, each face with its name; they lay over the castaway's name. "Also started" past four is three faces and "+8".
- **An end card with five winners or more** is four across with whole names; the winner's slide shows everyone who won, six across (it drew five of the couch's twelve and dropped the rest).
- **In the watch along's door,** whoever hasn't picked is one line at the foot, and the bench is yours and the two that scored most.
- **A long name is a step smaller, never cut** ("Christo…" on Scores, bingo's cards, the lives chart, the end card).
- **Decided here:** a ranking game's row says how sure you were beside the rest ("Your 2nd · Dana and Jordan were surer"), not eleven places; a pool's night on lives counts what it cost past
  three people; a team's nights on the slide are its faces alone past four.
- **What held untouched:** Standings, Scores and the season grid, the Games tab's card (its six rows were the model), Home, the Games sheet, the race graph, the end slide's pictures.
- **A tool:** `game-types-world.js up … --people=12` (scripts/dev-test/more-people.js) seats twelve in every witness game, each new one playing a different one of the four's night each episode.

**From the check** (l7-p18-critique.md 28/40, l7-p18-cold-read.md; PFD 72 in the critique), in one batch
- **"Ep 13: No lines" on a night with four:** the page's line for bingo and Weekly Calls read a number their state doesn't hold. It reads theirs.
- **A head to head's night without a game of yours** says your record, never a gap in points ("1 point behind Riley in 5th" over a ladder of records).
- **"Christopher, Dana and 6 more said it too"** where Dana had said the other right answer: with two right answers it's "8 others were right too, so it pays nobody".
- A break is drawn where the six rows skip places; "Everyone's guesses" over everyone's guesses; "also" goes when it's on every face; the door says "No pick tonight · 5 in a row" and
  "5 others haven't answered yet".
- **Couch teams level at the top** are "The teams finished level", on every view; it said "Your team won" over "tied for 1st".

## 2026-12-22 · Lane 7, part 17: who's just above by their place, a captain, double points, bingo and trivia (the redesign lane, session 67; BACKLOG 622)

The main session's order (5:35 AM): the leader line, then the grid's cells outside the fourteen tiles that any game can turn on (44 of the 94 open), then the sports auction, which
moves to part 18: its places nobody bid for are filled at random, so a team could end with no quarterback, and that's an engine change with its own screens. Intent
l7-p17-marks-intent.md (intent:wireframe), PFD l7-p17-marks-pfd.md (solve), Impeccable shape l7-p17-marks-shape.md; the check l7-p17-critique.md (28/40),
l7-p17-pfd-eval.md (71), l7-p17-cold-read.md, on the frames before the one batch that followed. Story https://claude.ai/artifact/NqRLjNWezzeDNRqsjMgtC9; the grid version 26.

**Who's just above, one rule on every line** (src/lib/game/next-up.ts, tests/next-up.test.js; the main session's words)
- "3 points behind Riley" is the leader; from 3rd down "3 points behind Riley in 2nd"; two or more level there, "3 points behind 2nd" (and "behind 1st"). Lives, couch teams, a market's
  dollars, episodes won ("Riley in 2nd has 3"), roto points, the reveal, the bell, the watch along, a season's end and the graph's sentence all take it. "· Jordan has 30" is off the card.
- A pool on lives named the first in the list with more lives, not the nearest. A finale line has a test that does what it says and checks it wins against both of the others.

**A captain**
- **Nobody chosen is a move.** When a captain goes home or is benched nobody counts double until another is named, and every view said "All set". "Pick a captain" is due wherever a
  lineup's ask is (action-items.js, `captainless`): Home, the Games row, Tonight's strip, the card, the reminder. **Decided here:** it's due like a lineup, not a hint.
- **Asked where the lineup is:** the page's panel leads with the starters as faces; one tap names them, Undo in the toast. The sheet's captain row says what it does ("Pick who scores double"), the
  chosen one the grey lift, not white.
- **On the watch along,** the page's quiet "×2" on their face, in the row and on the door. A face's moments are at what they paid ("+4 −2" beside +2); they were the game's plain points, so a
  captain's night, or a double one, never added up.
**The next episode counts more:** the row's fact starts with it, in the finale's form: "Ep 6 counts double · You and Sam · 4.5 behind" (the gap without its unit, as the watch along's); a due move
keeps its line, and Home says it beside the game ("Pick Two · finale counts double"). A game whose named episode is the finale says "Finale counts double" too, and so does the bell the
night before. The top scorer's twist isn't said ahead: it's the chooser's secret till it airs.
**Bingo's reveal is your card:** the squares that came up lifted, a full line ringed in green, then the ladder; it was a table and a number. "You've won it: nobody can catch you" when nobody can fill
enough lines (eight a card), where it said "nobody outscores you by more than 18".
**A game's own trivia** (typed, or Two games at once; Tonight's round is for everyone)
- **A round is its questions.** Once graded, each is a question of its own (answers.ts roundQuestions), so the night is "2 of 3 right" on the card, the slide, the bell and the page, with who got
  each; it said "Trivia about the episode before · 1 of 1 right" of three. The season's row is one, its nights with the number right.
- The move is "Play the trivia"; the round "Trivia on Ep 5"; the game "Trivia on each episode".
- **The watch along said "New · No points yet" all season** of a game of trivia: it graded without what only the server knows (answer-points.ts serverFacts: a round's key, an episode's facts, the
  couch's word). Every such game's place was wrong there.
- A choice or a number that was right read "Someone" on the opened card.

**From the check, in the batch**
- **A bingo ring only on a line that counts:** three rings sat over "+2 lines", one still waiting on a second say. The page's cards and the mini too.
- **The card of a trivia game doesn't say who went home:** it was the answer to the round still to play.
- **The bench is at what it would have paid on a doubled night** (team-episode-breakdown.ts): +2.5 sat under starters at twice theirs, and "starting Devin would've put you 2nd" was worked out short.
- **"Pick a captain" says why it asks again:** "Thien went home · locks Wed 8 PM", or "Thien's on your bench".
- With a mark in front, couch teams' line says whom the gap is to: "Ep 6 counts double · 4.5 behind Jordan and Riley" (Your team is on every other line of the row). A team's night says "on average".
- A trivia question about people has their faces, on the page and in the reveal; the ×2 sits inside the photo's corner; the bell says your place first, "finale counts double" after it; "You've won
  it" where the last round is too small to catch you.
**Not taken:** the card's button in yellow (part 16's: one yellow a screen, the strip's); "counts double", "Double points tonight" and "double night" as two words, not three (before, during, after); the
trivia round's "+1" beside its name.

**The grid:** 44 cells closed by a frame of the final code, none marked as not applying (a captain 13, double points 13, bingo 12, trivia 6), and a trivia game's row, card, bell and watch along,
which it had as "doesn't apply", are frames too. Left open: the sports modules (50 cells: categories 22, a bracket 13, a slate 9, squares 6), lane 6's.
**A doubt:** once a bingo season ends, the game page, its card and the reveal say "You won" while Home and the Games row say "You lead · Sam still has to watch" (BACKLOG 622).

Checks: tsc; eslint at HEAD's count on every touched file but the world script's four `require` lines; the unit files 3,730 of 3,732 (2 skipped); new: next-up, captain-move, answers-trivia-round and
bench-double-night; scoring-shapes --diff, every read the same. No long checks: nothing scores or ranks differently. CARDS_FORMAT 29.


## 2026-12-22 · Lane 7, part 16: a game's card on the Games tab, closed and opened, for every kind of game (the redesign lane, session 66; BACKLOG 622)

The grid's last column. Since release 2 the only card a game has is on a show's Games tab (board.tsx GameCard); the column was still "Tonight's card" and its three
frames showed that. Twenty-four witnesses shot closed and opened, before the start to archived, as a player, a watcher and someone behind. Intent
l7-p16-card-intent.md (intent:wireframe), PFD l7-p16-card-pfd.md (solve), Impeccable shape l7-p16-card-shape.md; the check l7-p16-critique.md (27/40),
l7-p16-pfd-eval.md (67), l7-p16-cold-read.md, on the frames before the one batch that followed. Story https://claude.ai/artifact/SkoeXEWNQn7Zqos12josWD; the grid
version 25 (59 open to 0; 58 by a frame, 1 marked as not applying).

**Opened, it's one list** (card-rows.ts cardList, card-open.tsx)
- **A row a person, by what wins the game,** with their night under their name. It was the standings, then the same people again in another order.
- **The last column is what wins:** hearts, wins-losses-ties, episodes won, dollars, a run, a bank; its head says which. A pool on lives showed a streak.
- **No place where nobody's placed:** the couch together (what each said, how often they've been right, the nights kept), season calls before a point (whom each picked to
  win, "up to 44"), someone who's out ("Out after Ep 4").
- **Couch teams are groups,** a head a team with its own place, night and number. Their place is among the teams on every view (modules.ts leadWords: 2nd of two, never "3rd").
- **Yours says why,** each reason with what it paid or cost, then what your bench scored, or what a pool still lets you spend.
- **A sheet's questions are a row each:** what happened, whoever got it in colour. Who said what is the page's Scores (Called It ran over 1,900 px, Bank Night over 2,300).
- **What you need comes first on the finale's eve** (page-parts.ts pageNeed). Then the night's one line, then who has moved for the next episode, in the move's word.
- **Before the start** it's the game set out at zero and who has whom; **a draft on,** everyone's picks in the draft's order; **over,** the season in what won it (who won each
  episode, the cuts, the nights, the parts; else its line), what carried it, what the bench cost, the final table.
**Closed**
- **Before anything's played the second line is what the game is** (page-parts.ts headLine); when it starts is the last row.
- **Nothing twice:** no chip beside the couch's hearts, "Still in" once, no "No answers on Ep 5" over "0 points". A sheet's marks sit under the night they were for.
- **"3 behind Riley · Jordan has 30":** the gap stays to the next place up, and whoever leads is named with it (all three reviewers took Riley for the leader). **Decided here,
  on this card only;** Home, the Games row and the watch along still name the next place alone.
- **The best of a night counts everyone on it:** "same as everyone", "tied with Riley for best", "you and 2 more won it" (glance.ts levelWith). One word for a tie, the main
  session's note.
- **A week you sit out says so,** in place of a tick over a lineup that isn't playing. An owed move's button has an edge.
**Said wrongly on more than this card, and fixed at the source**
- **"You win if you outscore Riley by more than 6.5" wasn't enough** with someone else still able to pass you (a market did exactly that and lost): it's "You need to…", or
  "You win if nobody outscores you by more than 9", whenever more than one can still come (finale-need.ts; the game page and the watch along's door say it too).
- **"Led all season" of someone who was 2nd on the tie-break** (weeks won: alone ahead now); a secret role's points under the whole season's line; "the finale" of a game
  that ended in Ep 8; "20 points" of 20 right calls; "You said · not it" of an over or under you got right (league-moments.tsx).
- **A market's night is in its money** (glance.ts worthMove: "no change" beside a team up $35), and an Outlast's is what it did to the total, a new castaway's points with it
  (+11 everywhere; it was +6 on the card and +11 on the season's line).
- **A finalist isn't greyed as gone home** on the team's faces (the user, 2026-12-21: "never out").
**Marked as not applying:** *Your answers, over.* The season question by question is the game page's Your answers; the card ends on the season's line and the table.
**The grid:** its pictures travel in the page (game-types-grid.js `--inline`), named by what's in them: the merges had renumbered them all, and 595 names passed the 511 files a
version holds. A sports line read `view: 'chip'`, which isn't a view, and stopped the page's script at that frame: 'wa'.

## 2026-12-22 · Lane 7, part 15: the auction, and Home's and the Games row's last cells (the redesign lane, session 65; BACKLOG 622)

"An auction draft" is an option of Start a game's Fantasy league, and the engine and the route have taken sealed bids since step A10, but no screen ever sent one: the
page drew a blind draft whose Lock in the server refused, the room said "No draft room here", Home and the Games row said "Set your lineup each episode", and at
Ep 1 everyone was given a team at random. The main session searched production's backup of the 20th (no league has used one) and said to build it in this part.
Intent l7-p15-auction-intent.md (intent:journey), PFD l7-p15-auction-pfd.md (solve), Impeccable shape l7-p15-auction-shape.md; the check l7-p15-critique.md (23/36,
Nielsen; error recovery n/a), l7-p15-pfd-eval.md (41 before, 73 after), l7-p15-cold-read.md, all on the frames before the one batch that followed. Story
https://claude.ai/artifact/YbHm1ytCQdsueAGsQpQjxe; the grid version 24 (168 open to 147: 8 closed by a frame, 13 marked as not applying).

**The bidding room**
- **Your four biggest bids can never add up to more than $100** (auction-sheet.ts), with $1 kept for each place that has none, so whoever you win can be paid for. The
  engine takes looser sheets and passes over what can't be paid; the room doesn't offer them.
- **A bid arrives priced:** a fair share of what's left; a backup's just under your lowest, since it spends only what an outbid gives back (at $1 it lost to anyone's $2). Up
  and down by $5 or $1, landing on the fives; never a typed number.
- **"Backup" goes by the prices, not by who was tapped first:** bids settle from the highest down, so a dearer "backup" was bought first.
- **Change leaves the bids you had in** until you lock the new ones over them (it took them out first, so whoever only looked had none in at the close). The server now lets
  your own sheet go over itself; someone who's in still isn't bid for again by whoever runs the game.
- **Locking in short asks once,** saying how many you'd be given and the money that goes unused. Nobody is told what isn't so: "whoever's left", drawn at random.
- **The rule once,** before the first bid: win four with $100 of play money, in secret, the highest bid gets them and pays that much, a tie is drawn at random.
- **Kept on the phone** (localStorage) till locked in; a bid for someone away starts empty and isn't kept.
**The opening**
- **What everyone bid is kept with the game once it's settled** (state.auction.bids), nobody's before. **Decided here:** anyone in the game can see everyone's bids afterwards,
  the losing ones too.
- **One castaway a beat, dearest first;** a tie says it was drawn; a higher bid that couldn't be used says why ("had a full team by then"). The $1 ones nobody else wanted and
  the places filled are one last beat. "Tap for the next one" till the first tap. Once a device, then the teams with prices, a face opening its own bids again.
**What the app says of it**
- Home "Place your bids · Auction League · $100 to spend", the Games row and Tonight's strip the same move, a reminder "Place your bids, or be given whoever's left", and once
  you're in "Bids in · waiting for Jordan and Sam" (not "$4 left": money you didn't spend can't be used). A blind draft gets the same: "Picks in · waiting for Sam".
- The bell when whoever runs it opens a secret draft ("Auction League: the bidding is open / $100 for a team of 4"): with no turn to come to, nobody heard it had begun.
- The dollar sign everywhere in an auction ("paid $5", "Everyone has $100 to bid").
- **A sport's auction isn't offered** (sports.json `held`, and the Bids way left out for a sport): 270 players and fifteen places want a search, positions and another sheet.
**An over or under between episodes** says your side, then the count you've seen: "You said over 6.5 · idols played: 4 so far", and past the line "right, idols played: 11"
(hub-standing.ts lineOf; it said "Points at the finale" all season). No "1ST" on the show's poster for everyone in a game nobody has scored in.
**Small ones on these views:** questions asked once leave nothing to set each episode, so no "All set for Ep 6" and no tick; Home holds its rows' height while the couch's
read is on its way; a head to head decided by its record says how ("Riley won with 6 wins"); a claim is "due", never "locks", on the Games row; Home's second move says
"Your turn in Couch Cup"; a castaway's card gives no place while everyone's level ("1st of 18" on 0 read as the best of them).

**Marked as not applying** (the main session's ruling, 2026-12-22; none for being hard to build):
- *Weekly goals (objectives):* Home mid, final, end; the Games row mid, final, end, archived (7). The row is where you stand, "4 episodes won", which the goals add up to; the
  goals are the bell's and the reveal's.
- *Bounties and secret roles (events):* Home and the Games row, mid and final (4). A bounty is told the night it's paid; a secret role is never on a screen someone could see
  over your shoulder.
- *The lineup on the Games row:* end, archived (2). It's over; the row says who won and your place.
"You win if Mike wins" stays open, never counted as built.

**Not taken from the check:** the finished row's place at the right of the winner's name ("Riley won with 6 wins · 3rd": part 13's layout); Home's second move above the rows.

Checks: tsc; eslint on the 36 touched files (each at HEAD's count but the world script's own `require` lines, 3 more); the unit files 3,565 of 3,567 (2 skipped; one timed-out
campaign case under load passes alone); tests/auction-sheet.test.js new (9 cases); scoring-shapes --diff, every read the same; scripts/dev-test/check-auction.js new, a whole auction
through the app, all pass. No long checks: nothing scores or ranks differently (the settle keeps the bids beside what it always wrote).

## 2026-12-21 · Lane 7, part 14: the bell's night, every kind of game (the redesign lane, session 64; BACKLOG 622)

At a reveal the bell says a row a game. Four kinds of game said nothing, some rows said only what happened and some only where you stood, and
"still 1st" was the bold line of six of Alex's rows. Intent l7-p14-bell-intent.md (intent:articulate), PFD l7-p14-bell-pfd.md (solve),
Impeccable shape l7-p14-bell-shape.md (A1 to A8, and what the check changed); the check l7-p14-critique.md (20/32, Nielsen; error prevention
and help n/a), l7-p14-pfd-eval.md (53 before, 69 after), l7-p14-cold-read.md, all on the frames before the one batch that followed. Story
https://claude.ai/artifact/Cbg9aPGA3PacxEsbqLm8DC; the grid version 23 (188 open to 168: 20 closed by a frame, none marked as not applying).

- **One grammar: the title is what happened, the body is where it left you** ("Called It: you got 2 right" / "Still 1st · 6 points ahead of
  Riley"). A place is the title only when it moved. The body holds 46 characters: past that the night's points go, never a name.
- **One read with the reveal's slide,** for every kind of game (season-episodes.ts nightPart), and the bell's own grammar over it in one pure
  place (src/lib/game/bell-night.ts). Weekly Goals, fresh picks, the show's calls and a game in stages are told now.
- **What the title says when your place held,** the first that's true: a bounty or a secret role that moved your points ("Brady's bounty won you
  12"), who won the episode where episodes are counted ("you won Ep 5"), a rule ("+20 points, double night"), who scored most for you
  ("Maggie scored 5"), how many of your people are left ("2 of your 3 still in"), what your team gained ("−$14"), else the night's points.
- **The same news in several lineup games is said once,** by the row nearest the top: the scorer, and someone who went home. The others say
  their own points. A game of whole teams keeps its own leaver.
- **A ranking says what the one who left earned you** ("+34 for calling Alexis"): "your 1st went home" is a loss's words in every other game. The
  slide keeps "Your 1st went home", with its rows under it.
- **A pool with two picks a night names whoever left** (it named the first pick, who had stayed), and says what can still save you: "2 lives and a
  buyback left". Bought back in is "you bought back in", never "your lives ran out". Won head to head, it says who you played.
- **Being out of a game is told once,** the night it happens. A cut to come says "next cut after Ep 6".
- **The finale's eve:** "Finale next" is on the first game going into it only; your lives come before your place ("Your last life · tied 2nd with
  Sam"); a semifinal is "you won the semifinal" / "You play Jordan in the final".
- **The bench says where it would have put you** ("Starting Mike would've kept you 1st"; it was "would've passed Jordan", which read as someone
  else's Mike). On the slide too. At the end, only to whoever came 2nd by less than their best lineups would have added: "You were 2nd · your
  bench would've won it". **Named choice for the user:** the PFD review would keep the end's line on the game's page.
- **Order:** a game you won, are out of or in danger in; games that ended; what you won or lost and who left; a place that moved; news; a place
  that held.
- **The draft's end is told** (new: "Couch Cup is drafted" / "You have Jelly, Aaliyah, Brady and Lewis"), once, to everyone but whoever's pick ended
  it: a snake, a blind draft, an auction, a draw. It rings as a new game does, so muting a show quiets it.
- **Waivers in the same grammar:** "Couch Cup: you got Ori" / "On your team for Ep 6"; "you didn't get Carter" / "Someone ahead of you did · pick
  a free agent before Ep 6 airs"; "your spot stays empty"; "swaps are still open". The show's name left these lines: the game is in the title. A
  reminder of claims due leaves the bell once that week has run, however early.
- **Not told, on purpose:** Bingo's night (its count moves while others watch, and its lines have rows), a season call that's still in, the moment a
  player scored for (too long for a title; the reveal and the page have it).
- **Two small ones from the main session:** the couch's feed says "Jordan got a bingo line in Ep 5" (it said "look at their card"; the row opens the
  card as before). Checked in the code, no change needed: "All set · 3 games start" isn't shown to someone with a draft or a first pick to make,
  since Home's plate is their move, or the draft it waits for, first.

## 2026-12-22 · Lane 8, part 4: the game page, a picture for every kind of game (grid-8; BACKLOG 622)

Intent l8-p4-page-intent.md (intent:articulate), PFD l8-p4-page-pfd.md (solve), Impeccable shape l8-p4-page-shape.md (A1 to A18); the check
l8-p4-critique.md (20/32), l8-p4-pfd-eval.md (51 before, 68 after, both before the batch), l8-p4-cold-read.md, then one batch and one
confirming shot. Story https://claude.ai/artifact/M22vAnp1YgwNrnVxAj8din. 49 cells closed (149 open to 100); the page has one left, the auction's draft, which lane 7 builds.

- **The own part** (src/new/show/own-part.tsx): one panel that draws what makes this game different, first on Who's in, Standings and Final. A
  race is a track with a lane a person; parts are a track with how each is played; couch teams are cards with their people inside; episodes
  won is a cell an episode; goals are a list with how often you hit each; a ranking is a bar a night under the most it could pay; a market
  is worth in dollars; the couch's lives are a mark a night. What it reads is made once, server side (page-season.ts, page-parts.ts, pure,
  tested in tests/page-parts.test.js).
- **Before the start** the page shows the rule at zero and who has whom, never "No places until Episode 6 counts". A drafted team is open;
  a lineup or a pick stays sealed.
- **The line under the name says what you do and how it's won**: "Start 3 each episode · first to 85 wins". It said "Lineup · first to 85".
- **The finale card opens on what makes you win** (finale-need.ts, the watch along's own words before the night starts).
- **The graph is a scrubber** (scrub.tsx): step back and the lines' ends, the places and the totals are that episode's; "Back to now".
- **How it was won, per kind**: "Won by 4.5 points · got there in Ep 13", "Won by 2 episodes · led since Ep 2", "Won by $48".
- **What changed** is a line an episode with a mark under it on the grid; a secret role, once out, leads it with what it paid.
- **The page opens on what was tapped** (the main session, 11:30 PM): `paths.gamePage(id, league, { ep, who, tab })` and the page's `?ep=`,
  `?who=`, `?tab=`. Nothing passes them yet outside this page.
- **EARLY is "So far"** on the doors, and best ball shows who counts by weight, with no tick (the main session's two).
- **Named choices, the defaults taken (the user can overturn them):**
  - The own part sits above the standings; your place is already in the plate.
  - Once a game of cuts is over everyone has a place and nobody is greyed out; a cut seat's line and grid stop at the cut.
  - Together ranks nobody: right answers, most first, no places.
  - A bank is whole numbers everywhere on the page.
  - Couch teams' graph is the teams', not the people's.
  - The best and worst night are words, not marks on the graph.
- **Wrong before this part, found by the checks and fixed:** Together ended with four people at 1st and "You tied for 1st"; a bounty chart
  showed with every bar even; The Market listed points nobody plays for; "T1 overall" before a game in parts had begun; a team game's
  finale and plate spoke of one person to someone only watching; a night four people tied showed one face; names cut in Outlast's
  rows and Together's answers.

Checks: tsc; eslint clean on the touched source files; the unit files 3,571 of 3,573 (2 skipped, 0 failing), new tests/page-parts.test.js (11
cases); scoring-shapes every read the same against c8a59a19. No engine, scoring or rulebook code changed, so no long checks. CARDS_FORMAT 25.

## 2026-12-21 · Lane 8, part 3: the watch along's row and door, the games that said nothing of their own (grid-8; BACKLOG 622)

Intent l8-p3-wa-intent.md (intent:articulate), PFD l8-p3-wa-pfd.md (solve), Impeccable shape l8-p3-wa-shape.md (A1 to A12); the check
l8-p3-critique.md (16/28, seven heuristics apply), l8-p3-pfd-eval.md (43 before, 68 after, both before the batch), l8-p3-cold-read.md, then one
batch. Story https://claude.ai/artifact/Pic61uDVQ1zEWmgZyK5bGo. Both columns are closed: 39 cells (283 open to 244).

- **One order on both.** The row's line: what the game's own rule did, then the standing while it fits (watch-line.ts; a part that doesn't
  fit goes whole, a word is never cut). Under each face one thing, in the game's measure. The door: what makes you win or what a rule did,
  the game's own part, everyone with a small line under each name.
- **Goals** are the slide's own rows (night-parts.tsx, shared): hit, by whom, who else did, what each paid, then the ones still to come.
  They're counted as the game counts them (each pick's hit, or a goal once), so "3 goals · Riley has 4".
- **Stages:** the track with who won a finished one; tonight's lineup is the stage's; tonight counts in the overall (BACKLOG 579's last
  piece). The row names both numbers: "3rd in New draft · 4.5 behind overall".
- **What a tribe is for:** "for Toka" under a face; a tribe you hold is a cell where the bench was (a bench never counts, the tribe does) and the
  last pair of the compare. It scores as the night goes, while the tribes are as they went in; a swap tonight waits for the results.
- **What an answer pays, beside who else said it:** "wins immunity · only you", "Sam too", "2 of 3 said it". Settled answers come first, on the row
  and in the door, with their mark and what they paid.
- **The finale says what has to happen** (finale-need.ts, pure, tested): "You win if you outscore Jordan by more than 6 from here", "First to 85: you
  need 10.5, Jordan needs 4.5", "You win if your pick stays and Sam's doesn't". Under each name what tonight added and what's left to make
  up. Where the night can't close the gap: "You've won it: nobody can catch you", "Can't win it now", "Nobody left". Nothing where it isn't sure.
- **A secret role is behind a tap**, "Show your role", the same for everyone: the phone lies on the table (the shape's A11, changed by the check).
- **Named choices, the defaults taken (the user can overturn them):**
  - Episodes won stand as the night began; tonight's points say who's ahead in this one ("+1.5 tonight · leading").
  - With the need in words at the finale, the ladder drops its bars and gives the line their room.
  - The tick on who counts in best ball is the ink's, not green: it sat beside a minus.
  - Whoever's still in comes first on a team, in the row and the door (it was the draft's order).
- **Wrong before this part, found by the checks and fixed:** every season bar in a lineup game was full (measured against tonight's points); a person
  asked for by name ("Who wins immunity?") was marked wrong as soon as anyone won it; "Immunity" sat under everyone who sat the challenge
  out; Bank Night's row had last week's bank and called a settled bet open; a captain's double was in the total and nowhere on the card;
  one of four players was left off every lineup ladder; a bounty's votes and a chosen twist reached the watch along only once the
  league was written again.
- **The end slides' three fixes** (the main session): a life bought back and a mulligan drawn where they happened, so the hearts add up; who the
  Traitor was and what it paid, over the turning point; "You led from Ep 3 on" where the winner led most of the season. "Show 16 more games" is
  the stage's own tap, since a button can't sit in a button.
- **Lane 7's words** (5b1523fb) reach these views at the merge. first-night.ts is theirs already, copied whole; modules.ts isn't, so until then a chip
  can say "Tied 1st" over 1st and 2nd.

Checks: tsc; eslint clean on the touched source files; the unit files 3,506 of 3,508 (2 skipped, 0 failing), new tests/finale-need.test.js (8
cases) and tests/watch-line.test.js; scoring-shapes every read the same against 752f11e9. No engine, scoring or rulebook code changed, so
no long checks.

## 2026-12-21 · Lane 7, part 13: Home with a real person's games (the redesign lane, session 63; BACKLOG 622)

Home's plate and the Games row, seen with three games at a time as a real person has them, in every state. Intent
l7-p13-home-intent.md (intent:articulate), PFD l7-p13-home-pfd.md (solve), Impeccable shape l7-p13-home-shape.md (A1 to A12); the check
l7-p13-critique.md (22/32, Nielsen; recovery and help n/a), l7-p13-pfd-eval.md (50 before, 72 after), l7-p13-cold-read.md, then one
batch. Story https://claude.ai/artifact/L5Hf9hAiiY1SYoVpKAZTeB; the grid version 22 (316 open to 221: 60 closed by a frame, 35 marked as not applying, below).

- **Before the start, each game says what it asks.** "3 games start" on the head, a row each: "First to 50 wins", "Playing Ada", "Last place
  is cut after Ep 7", "Your best 2 count each episode", "The most valuable team wins", "2 stages · Guillotine first". It said "3 games start
  Ep 6" and nothing of any game.
- **A move due keeps your standings.** Under the yellow plate, up to two rows of your other games, one in danger first. Someone with one pick
  due saw nothing of the rest, a couch on its last life among them.
- **A game that ends while the season goes on is told on Home until the next episode** ("Race to 50 / You reached 50 first"); it left Home
  the night it ended. With every game of yours over, the plate no longer says "All set · 4 of 4 lineups set".
- **The season's end is a row a game,** the title's first: the winner's face, the name, who won and how, your place at the right. The face
  band is gone (it named the same games as the lines). The title counts your wins of every kind ("You won Guillotine and 2 more"); with none
  alone, "Your team won Tribe Lineup", "The couch won Together" (it said "You and 3 more tied in Together"). Short games over mid-season
  say "Your games are over", never that the season is.
- **Bingo and a game at your own pace crown nobody while someone has episodes to watch:** "Alex leads · Sam still has to watch", as the bell
  waits (couch-hub.ts stillWatching).
- **The words, each one rule in the shared reading** (modules.ts, couch-hub.ts): a place is tied only when it's shared, never when the
  values are level and the engine split them ("Tied 4th" in a game of four; "Tied 1st" and "Tied 2nd" for one pair of finalists); a tie
  names who against the place ("Tied 1st with Riley · 4 episodes won"); a couch team is its people ("1st · You and Jordan · 1.75 points
  ahead"); weeks won say what the one above has, or the one below when you lead ("Jordan has 7"); a last head-to-head game says its episode
  ("Beat Riley in Ep 5 · Ada next"); the final is "In the final · you play Jordan"; a game in stages says "overall"; "Last life · Shared by the
  couch"; Long Game, whose points wait for the finale, "Your pick to win: Mike · still in".
- **The Games row** shows "At risk" and "1 life" in Live Red as Home does, puts a finished game under the running ones, and keeps "Tied" on a
  finish. The couch's own loss no longer wears a win's green.
- **Home's hero: a show you play on leads one you only follow** (the main session's rule), unless that one airs today; "play on" is a game
  that can still move for you (action-items.js `playsOn`, read at your mark). new/hub/next-show.ts, tests/next-show.test.js.
- **The picture keeps its place when the plate grows,** so the show's name no longer lies on the host's face.
- **The engine: a seat out of the playoffs makes no more moves** (the main session, as Yahoo's "Lock eliminated teams"). No claim, no free
  agency, no automatic fill; whoever they hold stays theirs (MatchupLogic.isOut, WaiverLogic.doneProblem and movers; seat-done.js reads the
  same). Someone who hasn't watched the week is told "Reveal episode 11 first" as everyone is, and so is whoever runs the game claiming for
  a seat that's out.
- **Tried and dropped:** Weekly Goals saying last night's goals ("4 episodes won · 3 goals in Ep 5"): both reviews found it hid where you
  stand. So the goals' own cells stay open.
- **Not taken:** the record in a head to head's row ("4 wins, 1 loss": the page's); how a head to head decided by its record was won.

**Marked as not applying** (the main session's rulings, 2026-12-21; none for being hard to build):
- *The bell before the start, 20 modules* (points-race, streak, still-in, head-to-head, weeks-won, race, co-op, worth, objectives, stages, teams,
  lineup, best-ball, team-roster, fresh-picks, pool-pick, draft-board, answers, season-calls, before-start): the invite, the made-game line
  and the first reminder say a game is starting.
- *Home's row*, one fact, where you stand, and none of these leads a kept tile: bench-left (mid, final, end: what a night left out, said by
  the reveal, the bell and Scores); extras (mid, final: in hand, said on the page and at the pick); payoff (mid, final: how a question pays,
  said beside the answer); group-slots (mid, final: which slot a player fills, the page's).
- *The Games row*, the same: bench-left (mid, final, end, archived), extras (mid, final).
- *Kept open because the module leads a tile or an option:* objectives, events (a bounty, secret roles), live-line (over or under), the
  lineup's own words.

Checks: tsc; eslint on the touched files (each at HEAD's count but the two world scripts' own `require` lines, 3 more); the unit files 3,493
of 3,495 (2 skipped, 0 failing), new: tests/plate-rows.test.js, tests/next-show.test.js. Long checks, for the engine's lock: scoring-shapes
--diff, every read the same; golden.js against a22075be, 118 games on 5 seasons and 14,140 reads, every one the same (Below Deck 11 and 12
made no game here: that show isn't set up as a game in this database); blind.js on The Challenge 41, 125 games all played through, one of
them a head to head with playoffs. The blind run was stopped after that season (half an hour each); the season rehearsal wasn't run.
## 2026-12-21 · Lane 8, part 2: the reveal's end slides (grid-8; the main session, 8:10 PM: "two-thirds empty")

A season's end was "YOU WON", three small faces and a black screen. Impeccable alone (bolder, then the craft floor), as the note asked: no
new round. Story https://claude.ai/artifact/N2jnds9cGRy4zfWv5j5nHu.

- **The winner owns the slide as a team owns its half of a matchup** (won-picture.tsx WinnerField): their face at 184 px, crowned, on a
  field of their own couch colour that fades into the ground, the title over the ground at its left. A tie, a couch team and the couch:
  each face on its colour, the colours blending where they meet. The crown is green only when you won, as the title is. Everyone else is
  under it by place, each a step smaller.
- **How it was won, one picture a kind** (src/lib/game/won-story.ts, pure): points and a bank a race; a pool on lives a line a person,
  broken by a cracked heart where a life went; a streak its nights, bright through the best run; a head to head's playoffs the bracket with
  the winner's way through; questions, calls and lines a bar an episode; episodes won a cell an episode; Together everyone's right
  answers under the nights the couch lost a life; a game in stages its stages' nights in one race. Season calls and a market keep no
  nights, so they are totals. A picture whose numbers don't come to the table's is never drawn.
- **One key for all of them, the race graph's:** yours white, the winner in the colour of their field, whoever the line names in theirs,
  everyone else quiet.
- **The turning point:** "Jordan led until Ep 5" only of someone who had led most of the way; where the lead kept changing hands,
  "Jordan went in front in Ep 11" (the first frames said "Riley led until Ep 11" over a graph led by somebody else).
- **Motion:** the picture draws an episode at a time (up to 0.9 s), then the winner, the crown and the line land with it: about 1.5 s,
  and a tap goes on at any moment. The line waits for the winner, since "Sam never missed" told it early. Reduced motion: all there.
- **It fits the phone it's on:** the picture takes what the stage has left, measured (360 by 667 holds every kind).
- **Decided here:** a stage that ends with its whole game has no slide of its own ("Jordan won" twice, a tap apart). "Your season" says
  "You won 3 of 5" and drops its race, which was the first game's again. The game page's end card keeps its small podium.
- **RaceChart** (the sports lane's, shared) takes `height`, `paint` and no `onLit`: without it the graph is a picture, no buttons in it
  (the "button inside a button" on the end slide, BACKLOG 624).

Checks: tsc; eslint clean on the touched source files; the unit files 3,494 of 3,496 (2 skipped, 0 failing), tests/won-story.test.js new
(8 cases). tests/game-spec.test.js's round trip left out the show's word for its groups, which game-rules.ts passes: it failed only with
the One From Each witness in the database. No engine, scoring or rulebook code changed, so no long checks.

## 2026-12-21 · Lane 8, part 1: the reveal's game slide, every kind of game (grid-8; BACKLOG 622)

Lane 8 has the reveal, the watch along's chip, row and door, and the game page; lane 7 the bell, Home and the Games row. Intent
l8-p1-slide-intent.md (intent:articulate), PFD l8-p1-slide-pfd.md (solve), Impeccable shape l8-p1-slide-shape.md (A1 to A14); the check
l8-p1-critique.md (15/24, six heuristics apply), l8-p1-pfd-eval.md (45 before, 70 after), l8-p1-cold-read.md, then one batch. Story
https://claude.ai/artifact/UU3RLWhRfzoBgdBDJuHTHv. The reveal's column is closed: 33 cells (316 open to 283).

- **One slide for every game, five parts in one order:** the news, what it means, yours as rows, one line when a rule did something,
  everyone. A new kind of game fills rows (reveal-slides.tsx NightRow), never a layout of its own.
- **The news is the night in the game's own words** (episode-view.ts plainNight beside nightOf): "2 of 3 right", "+180", "Your 1st went
  home", "3 of 5 goals", "Saved by Riley and Sam"; the place and the gap under it. **A last night says how you finished**, in green only
  when you won, for every kind of game; the pick that went home is the line under it.
- **A row:** a 40 px tile with its tick or cross, the name, every reason with its points (whole, never cut), the couch's faces who chose
  it too, the points at the ladder's right edge. A rule that decided the pay is said ("Only you had it", "Split with Riley", "Riley and
  Sam said it too, so it pays nobody"); a wrong answer says what was right.
- **The rows add up to the night:** a bank's ticket has a row, a bounty and a secret role are rows, predictions stay under a shared
  lineup's faces, couch teams show each person's night and "average", totals keep their decimal at any size.
- **The one line** (slide-rows.ts ruleLine, extrasLeft): "Double points tonight, chosen by Jordan", "Sam was the Traitor", "You can still
  use a mulligan and buy back in once", "Your bonus bets covered 20".
- **Everyone's night in words** where a number can't say it: "Alexis went home", "Used a mulligan", "Bought back in", "3rd in New draft",
  "Won it · 4 points" beside episodes won, "Cut Ep 8" once a guillotine is over. A record is in words ("1 win, 3 ties").
- **Named choices, the defaults taken (the user can overturn them):**
  - Someone who goes home from your bench isn't the news: the place is, and they keep a row ("Went home · on your bench") and the
    replacement owed. All three checks read "Linnea went home" in red as a bad night on a night that led. The bell reads the same words.
  - Points lost are in the ink of points won, with a minus: DESIGN.md's "red is for leaving" over the shape's A4.
  - Grey is only someone who left. A wrong answer keeps its colour and gets the cross.
  - A game over before the episode has no slide.
- **Bugs found and fixed on the way:** the winner you had called read as "Out" at the finale; a win was in red when someone on the bench
  went home; a pool's second pick was never named; the reveal read bingo and calls with the link's couch (often none), so your own ticks
  settled alone and the slide's lines disagreed with the game's page (28 against 21); the winners' slides said dollars, episodes, calls and
  lines as points, couch teams by seat, and a game won together as a four-way tie.
- **The witnesses:** game-types-world.js `--rules` (a race to the finale, a double-points twist, tribe slots, Weekly Goals W21, One From
  Each W22) on the season's real votes and tribes (.ui-atlas/tonight-round/real-votes.json, local only); `--through=7`; the games of
  questions hold the real season's moments now, so "Who wins immunity?" settles as it happened.

Checks: tsc; eslint clean on the touched source files; the unit files 3,486 of 3,488 (2 skipped, 0 failing), tests/slide-rows.test.js new;
scoring-shapes every read the same. No engine, scoring or rulebook code changed, so no long checks.

## 2026-12-21 · Lane 7, part 12: out of it, and over (the redesign lane, session 62; BACKLOG 622)

Two wrong things said at a game's end: someone out of the playoffs still asked to "Fill a spot" (first, at the main session's ask), and a
bell that never said how a game was won, and said a wrong winner for some. Intent l7-p12-end-intent.md (intent:articulate), PFD
l7-p12-end-pfd.md (solve), Impeccable shape l7-p12-end-shape.md (A1 to A7); the check l7-p12-critique.md (26/36, Nielsen; recovery n/a),
l7-p12-pfd-eval.md (39 before, 72 after), l7-p12-cold-read.md, then one batch. Story https://claude.ai/artifact/FWzF4Ca1zzja3cBt4ZHFnp;
the grid version 21 (347 open to 316).

- **One rule for a seat that can't score any more:** src/lib/game/seat-done.js (cut, a pool's lives gone, out of a head to head's
  playoffs), the sports lane's lineup-due.js as the pattern. Home, the strip, the Games row, the page, Waivers, the hourly reminder, the
  waiver pushes, the Nudge, a sheet's move and the reveal's claim read it. The playoffs' part is read at the seat's own mark: the ask
  stays until their reveal, since its going would tell them.
- **How far you went, then your place:** "Out in the semifinal · 4th", "Missed the playoffs · 5th", "Out in Ep 8 · 4th", "Out of lives ·
  3 still in". A row's column keeps the place, muted. The page names who's still playing for it and when; the lineup panel is "Your
  team · Still on the show", with no count and no lock.
- **The end line:** "Jordan won Lineup League" / "By 8 points · you were 3rd"; yours "By $48 · Alex was 2nd". The how is Home's
  (`endHowOf`) without the "won" the title says; "final results" is gone. New hows on every view: "with 13 right in a row", couch teams'
  "by 6 points", the couch's "with 1 life left", "by 835 in the bank", "last one standing" (was "last one in"). Two level at the top are
  "tied for 1st", never both "won".
- **The bell reads the standing Home reads** (couch-hub.ts gameWordsAt over standingAt), so question games, Weekly Calls, Bingo and games in
  stages are told. It said "You and Alex and 2 more tied for 1st in Cut & Redraft" where Jordan won by 14.5.
- **Bingo and a game at your own pace wait for the last of you** (named choice, decided): totals still move while someone hasn't watched,
  so the first to finish would keep a winner that changes. Everyone is told once the last seat is through. Someone who never watches
  leaves it unsaid; Home still shows it.
- **One row a game at a reveal, the most about you on top:** a game you won or are out of, then what else you won or lost, then news, then
  a place that held; endings by where you finished. The night and the finale next are one row ("Bank Night: +48" / "Finale next · 2nd ·
  775 behind Alex"). The finale's row takes the eye: the trophy means over, and nothing else.
- **The night you go out says so:** "Rivals: you're out in the semifinal" / "Alex 10.5, you 3.5 · you finished 4th" (it said "Down to 4th").
- **A game's start has no bell line** (named choice): the couch hears when it's made, the first lineup or pick has its reminder. Those
  cells stay open on the grid until the main session or the user says they don't apply.
- **Not taken:** a green trophy on your wins (the order says it; a colour on one kind of row makes the loudest row in a list of lines).

Checks: tsc; eslint on the touched files (each at HEAD's count); the unit files 3,479 of 3,481 (2 skipped, 0 failing), tests/seat-done.test.js
new (5 cases); scoring-shapes --diff --ref=99331c20: every read the same. No long checks: the engine (state-logic.js) is untouched and no
scoring, rulebook or ranking read changed.

## 2026-12-21 · Lane 7, part 11: head to head's final and its end (the redesign lane, session 61; BACKLOG 622)

The checks' P0 from part 10 ("Jordan won · you were 4th" over a ladder with Ada 1st), and the main session's cut words on the watch along.
Intent l7-p11-end-intent.md (intent:articulate), PFD l7-p11-end-pfd.md (solve), Impeccable shape l7-p11-end-shape.md (A1 to A10); the
check l7-p11-critique.md (21/32, Nielsen; error prevention and recovery n/a), l7-p11-pfd-eval.md (43 before, 69 after),
l7-p11-cold-read.md, then one batch. Story https://claude.ai/artifact/RK9TuU2oRU1EJEPNyBzQVs; the grid version 20 (352 open to 347).

- **What was really wrong:** not the ranking. The game wasn't over. The watch along asked tonight's draft whether the game had ended, so on
  the night of a game's own last episode the first moment scored read as the final's result, and its rows were then tonight's lineups in
  tonight's order. Every game that ends on the episode you're watching had it (a short game's last night, a race).
- **Over means its last night's results are in (A1):** live-games.ts reads what's settled (over, who's next, how far each went) from the
  league as you've seen it, never the draft. A game over before tonight ranks by its season, and tonight's moments don't move it.
- **What orders a head to head (named choice, decided):** how far each seat went in the playoffs, then the record: the engine's order
  already (Seq.recordKey), so no place moves. Each row says it: "Won the final", "Lost the final", "Out in the semifinal", "In the final",
  "Missed the playoffs". The record steps back, headed "before the playoffs"; its wins chart stops where it does; "points for" is the
  matchups' (what splits a level record), never the season's total. One reader: src/lib/game/playoff-runs.ts (tests/playoff-runs.test.js),
  for the page, the door, the reveal's ladder and slide, the end card, Home and the Games row ("Alex won the final").
- **A level playoff game** goes to the better seed; the words are "better season" ("Level with Jordan in the final, 8 to 8 · you had the
  better season"), since "seed" explained nothing to the cold read. "You won by 0" and "on the tiebreak" are gone.
- **The final's night:** "The final · down 1.5 to Jordan"; whoever's out sees the final's two and their points, not their own starters.
- **A race reached tonight:** "You reached 50", never "0 points to the finish". A game's end on the watch along now says how it was won, as
  Home does ("Alex reached 50 first").
- **No cut words on the watch along (A10):** a first name on the cast row steps down in size and is never cut (ui/fit-line.tsx, measured);
  a mark is the moment's segment, its twist's thing or the rulebook's short name (lib/game/moment-mark.ts: "Immunity", "Idol", "Journey");
  a scored moment's games lead its line and wrap, in place of "Scored by y…".
- **Also fixed on the way:** the opened pair in a head to head said "Also started by" and named nobody; Matchup shows the points no starter
  carries ("Beside the lineup +2"), so its rows add up; the bracket says each side's points and who won.
- **Not taken:** place numbers hidden for the final's two while it plays (every ladder on the watch along stands as it is so far, under
  "Early"); the reveal's slide and its winner's slide as one beat (every game has both).

Checks: tsc; eslint on the touched files (each at HEAD's count or under: live-cast-card 9 to 7); the unit files 3,474 of 3,476 (2 skipped,
0 failing). No scoring, rulebook, engine or ranking read changed (state-logic.js untouched), so scoring-shapes is unaffected and no long
checks ran.

## 2026-12-21 · Lane 7, part 10: a lineup game's night on the watch along (the redesign lane, session 60; BACKLOG 622)

The watch along's leftovers (parts 4 and 5), the slice that closes the most cells with one design: Fantasy league's and Head-to-head
league's row and door while an episode plays, for bench-left, point-why, player-scoring and ownership (16 open cells; 14 closed, the
finale's bench left). Intent l7-p10-wa-intent.md (intent:articulate), PFD l7-p10-wa-pfd.md (solve), Impeccable shape
l7-p10-wa-shape.md (A1 to A12); the check l7-p10-critique.md (22/32, Nielsen; error prevention and recovery n/a), l7-p10-pfd-eval.md
(49 before, 73 after), l7-p10-cold-read.md, then one batch. Story https://claude.ai/artifact/UknCqkVD6PSyV8mmaHqmvB; the grid version
19 (366 open to 352). The frames are Survivor 51 as it happened with tonight's real moments: game-types-shots.js `--scored` scores
Episode N's real moments through Score it before your clock's 14:00 (journeys, advantages, a reward, the immunity a tribe or one person
won, who sat out; never a vote). New view `pair-W1..` (the door with its first differing pair opened); doors are shot whole.

- **Why:** the row gave each starter's points with no reason and put your bench off the edge at 390 ("BENC…"); the door compared two
  lineups pair by pair, so starters both of you had took two rows of three, its one reason hid a minus (Mike "0.5 · Immunity" was +1
  and −0.5), and nothing said who else started someone or what anyone's bench scored.
- **The row (A1, A2):** each starter's night signed, no words ("+1", a mixed night "+1 −0.5", the minus muted); your bench one cell
  pinned outside the strip's scroller, "Bench" over its signed sum, always muted (the cold read: in the ink it read as points earned),
  opening the door at the bench. The held height stays 52 px (the main session's ruling on PFD's open question: the chat is the watch
  along's focus, the user's words). Ownership isn't on the row (A3); a game over keeps part 5's end line alone (A4, named choice C1).
- **The door (A5 to A10):** the totals signed (head to head's at the lead size); **Both started** folds the starters both lineups have
  into one quiet line (each face opens its moments; "Same lineup as Jordan tonight" when all are shared); only the pairs that differ,
  each with its reason (a moment that scored for them by its segment, "Immunity"; one that cost them in its own words, since a
  segment holds its costs too and "Immunity" on a minus read as losing it; a mixed night leads with its split, "+1 · −0.5 · Went on a
  journey · Sat out a challenge"); a tap opens the pair to each side's moments, number first, for / nothing / against, then who else
  started them ("Only you started Mike", "Also started by Riley and Sam", nothing past half the couch) with the bench swing ("Only Ada
  started Ori · on your bench"), then the card as a link; **Bench**, a row a seat in the ladder's order (head to head the two), its
  faces that scored then the rest, the signed sum; a lineup game over, **Bench this season** ("Most in Ep 3: Ori +2.5", the season's
  sum; live-games.ts `door.bench`). Compare's label "Compare tonight with"; six seats' chips keep whole names and scroll under a fade.
- **Universal, not curated:** Intent's table of short words for Survivor's moments wasn't taken; a reason is the moment's segment or
  its own words, from the rulebook.
- **The reader:** src/lib/game/lineup-night.ts (splitOf, whyOf, reasonsOf, splitWords, benchLeft with `net`, holdersOf, onlyYours,
  compareOf, seasonBench), tests/lineup-night.test.js (11 cases); the server sends each face's moments (`moments`, with its event type).
- **Named choices kept:** the bench's number is its signed sum (C2); everyone's bench in the door, not yours and the compared seat's
  first (the critique's ask); ownership only in an opened pair.
- **Left (BACKLOG 622):** head to head over contradicts itself (the champion in the row, the season table in the ladder: the checks'
  P0, part 5's leftover, now framed); the finale's bench (nobody's benched in the witness); the opened pair taller than the door's
  window; ownership's scope ("of the 5"); the finale's stakes in the kicker.

Checks: tsc; eslint on the touched files (each at HEAD's count or under: live-cards 4 to 3); the unit files 3,465 of 3,467 (2 skipped,
0 failing); no scoring, rulebook or results read changed (a display reader, the live picture's extra fields), so no long checks and
scoring-shapes is unaffected.

## 2026-12-21 · Lane 7, part 9: a question game's season on its page (the redesign lane, session 59; BACKLOG 622)

The game page's open cells for the next tile, Prediction sheet, and the question games beside it: W8 Called It (who goes home, who
wins immunity where only the only one right scores, an idol, "Who will most of us say goes home?" settled by the majority), W9 Long
Game (the boot order, asked once), W10 Weekly Calls (live-calls), W12 Bank Night (a Betting pool; a pot that splits and rolls over).
Intent l7-p9-page-intent.md (intent:wireframe, a markdown structure spec), PFD l7-p9-page-pfd.md (solve), Impeccable shape
l7-p9-page-shape.md; the check l7-p9-critique.md (19/32: Nielsen, error prevention and recovery n/a; its design-review pass scored
21/36), l7-p9-pfd-eval.md (44 before, 67 after), l7-p9-cold-read.md, then one batch. Story
https://claude.ai/artifact/W4YjUKLwuEM66irs4FirPs; the grid version 17 (381 open to 368; the game page 22 modules open to 18). The frames are Survivor 51 as it happened (the
main session's 12:55 PM note): game-types-world.js `--real` runs the world on the Tonight round's local snapshot of the real season.

- **Why:** a question game's page told you who won and, one episode at a time, who said what. Your own answers as a season were
  nowhere; a payoff rule was said only on the night it settled; Long Game's boot order was a paragraph of eighteen names.
- **Your answers (Standings mid-season, "so far"; Final once over; src/new/show/your-answers.tsx, lib/game/answer-season.ts):** under
  the season grid, a card titled in the game's terms (Your answers, Your bets, Your calls). The verdict leads as the card's number
  ("25 of 35" / "right · 36 points"; a bank "1,952" / "bank from 500 · 34 of 52 bets won", rounded as the grid is). A row a question
  asked each episode, most points first: the question, "11 of 13 right" (a bank "won 11 of 13"), its points right (a bank's net,
  signed), a mark a night (right a filled green cell with a tick, wrong the quiet tag's cell with a cross, never red; no answer an
  outlined cell; "didn't happen" a ring; waiting a dot), thirteen a line, each line's first and last numbered. Under it, only where a
  rule applies, what the rule did to you: "You were the only one right twice (+6) · right with others once, which paid nothing";
  "You named what most of the couch said 2 of 9 times · no clear pick 4 times"; "Split between everyone right · rolled over twice ·
  your shares came to +62". Two questions in the same words each say their rule ("Who goes home? · the pot"). A row opens the couch's
  counts for it, best first, "The couch's hardest question" where it is, and "Each night on Answers" (the tab at the latest night).
  A question that never came up is one line at the foot ("Who wins immunity? · never came up"). A bank's bonus bets are their own
  line, so the rows add up to the bank. Weekly Calls reads its calls (a new `useEpisodesCalls`), the rest the answers read a night at
  a time (the Answers tab's own cached queries). A watcher, or someone alone, sees none.
- **The boot order (live-line):** slots six a row: the place, who went (34px), your call small in the corner where it differs, the
  mark; "same night" under a right slot from a night with two out (they count either way round); as many slots as you were asked
  (Long Game asks 18 of a cast of 21); "18 of 18 in place · +36", mid-season "7 of 7 in place so far · 11 still to come" with your
  calls still to come faded; a key line ("Who went, your call small where it differs"). Season picks' paragraph drops the order.
- **Folded in:** Your team's "Started every episode (9)" is "Started 9 of 9" (the main session, 12:55 PM); Pick Two's "doubled" is
  the small line's style, never condensed caps (the main session's note on 046-a6). Part 7 (2)'s and part 8's stories now open with
  "A made-up season with Survivor 51's cast: who goes home when isn't the real season's."
- **The batch (from the check):** the verdict as the lead number; the never-happened row to a foot line; bonus bets covered; the
  bank rounded and its share in the bank's number; the majority line as a result; "the couch's hardest" off your own line; the cells
  marks, not 20px buttons; the order's slots to the number asked, the same-night swap shown and named, its points and a key.
- **Named choices kept (the check's, the rules don't settle them):** rows by what they earned (the spec), not the game's question
  order; a cell is a mark and the row the target; a solo player sees no card (as Your picks).
- **Left:** your own answer in each cell ("Ep 4 · Lewis · right · +2"); a loser's side-by-side with the winner by question (the cold
  read); the season picks inside the boot order's card; Weekly Calls' rows have no number; the witness's real season never settles
  W8's immunity (every night "didn't happen"), so no frame shows the only-one-right line (unit cases only); the Answers tab's finale
  says finalists "went home"; Long Game's grid of zeros.

Checks: tsc; eslint on the touched files (each at HEAD's count; the new files clean but the test file's require()); the unit files
(see the hand-off), tests/answer-season.test.js new (11 cases); scoring-shapes --diff --ref=ac4759ed: every read the same. No long
checks: no scoring, rulebook or results read changed (a page's card and its pure reader, a world flag).

## 2026-12-21 · Lane 7, part 8: a finished pool's page (the redesign lane, session 58; BACKLOG 622)

The game page's open cells for the next tile, Survival pool, at the end and archived (W2 Pool Party; W7 Nine Lives for Last one
standing's extras and still-in; W6 Pick Two for Picks for points' fresh-picks). Intent l7-p8-page-intent.md (intent:wireframe, a
markdown structure spec), PFD l7-p8-page-pfd.md (solve), Impeccable shape l7-p8-page-shape.md; the check l7-p8-critique.md (22/32:
Nielsen, error prevention and recovery n/a), l7-p8-pfd-eval.md (64 before, 69 after), l7-p8-cold-read.md, then one batch. Story https://claude.ai/artifact/UYiK1ibYSRjW8Sth1oRvEX; the grid version 16 (388 open to
381; the game page 25 modules open to 22).

- **Why:** once a pool is over nothing showed your own picks as a season (Picks steps a night at a time, its Every pick grid five
  nights; Pick Two's Scores the same), and the extras were a date in a ladder row ("mulligan Ep 4") with no word of what they did.
- **Your picks (Final, end and archived; league-page.tsx YourPicks, lib/game/pick-season.ts):** under the season chart, a card: the
  summary in the game's own terms ("13 of 13 stayed"; a pool with no repeats "· 13 used, 5 never picked"; a lives pool "Lost a life
  Ep 10 and Ep 13 · won with 1 life left"; picks for points "56 points from 26 picks · best Ep 10, +12"), then a cell a night, five a
  row so a first name fits whole ("Sharonda" was cut at seven), seven for points: the episode, the face that decided the night (who
  went home, else your first pick; a second pick small on its corner; who went home greyed), the name, and one mark, **what the
  night cost you** (a cross where a life went or the run broke, a tick where it didn't; a mulligan's night ringed and ticked). Picks
  for points: the night's faces and points, "doubled" under a doubled night (the points are already doubled: "+6 ×2" read as 12).
  Then the extras the game has, each with what it did: "Mulligan · Ep 4 · Brady went home; it kept your life", "Second pick · 12 of
  13 stayed · cost you a life Ep 13 (Ori)", "Buyback · not used" / "bought back in Ep 11 · cost 2 points". A night opens its sheet.
  A watcher sees none.
- **The ladder once over:** a lives pool's winner under "Last one standing" (was "Still in"); an out row says its episode once (the
  chip), its line only the tie-break ("19 points, the tie-break"); a streak "13 in a row, to the end" (was "now"); the others' "Best
  9 · Ep 1 to 9" without "ended Ep 13" (that was the last run's end beside the best run's span).
- **Picks:** a night nobody picked says "Nobody picked for Ep 13" (was "Everyone who picked stayed in · No pick for it: you, Sam…").
- **Castaways:** "Whole season" once over (part 7 (2)'s leftover); a pool where you picked someone twice says "Last Ep 13", not "Used".
- **The witness:** W6's and W7's finale had no picks (every finalist is out at Ep 13, so handPicks found nobody); it picks from who's
  in the finale, the winner first (game-types-world.js).
- **Left (the check's, not taken):** the lives chart's fill can't tell 2 lives from 1 (PoolRuns); Pick Two's faces have no names and
  a tap opens one pick; nothing on the page says a second pick going home costs a life (Rules does); W7's winner row "Lost a life Ep
  13 · mulligan Ep 4" beside the summary's two nights. Weekly goals (objectives, weeks-won) and head-to-head picks: no witness.

Checks: tsc; eslint on the touched files (each at HEAD's count); the unit files (see the hand-off), tests/pick-season.test.js new;
scoring-shapes --diff: every read the same. No long checks: no scoring, rulebook or results read changed (the page's words, a pure
display reader, a fixture's finale picks).

## 2026-12-21 · Lane 7, part 7 (2): a finished lineup game's page (the redesign lane, session 57; BACKLOG 622)

The game page's open cells for the most-played tile, Fantasy league, at the end and archived (W1 Lineup League, W4 Rivals). Intent
l7-p7-page-intent.md (intent:wireframe, a markdown structure spec), PFD l7-p7-page-pfd.md (solve), Impeccable shape l7-p7-page-shape.md;
the check l7-p7-critique.md (21/32: Nielsen, error prevention and recovery n/a), l7-p7-pfd-eval.md (65 before, 71 after),
l7-p7-cold-read.md, then one batch. Story https://claude.ai/artifact/WCp5mr4dieq818vhkf4mhq; the grid version 15.

- **Why:** once a game is over My team becomes Final, so who carried you, who you wasted and what the bench cost were nowhere; the
  bench section hid at the end; Castaways opened on "Still in" (the winner alone); waivers said "Closed for now · Nothing to do this
  week" of a game that's over.
- **Your team (Final, end and archived; league-page.tsx YourTeamSeason, lib/game/team-season.ts):** under the ladder, a row a castaway
  you held, most points for you first, never-started last: the finish beside the name ("Won", "Finished 2nd" in full colour; "Out Ep 9"
  dimmed), "Started 8 of 10" (against the episodes they were yours; "Started every episode (9)"), the reason that scored most for you
  in the row's direction ("Voted out" on a row down on the season; the view's started lines carry each reason's points, `whyPts`), who
  else had them only where unusual ("only yours", "also Jordan's", "also Jordan's and Sam's"; nothing where most did), the points
  while you started them; each opens the castaway's sheet at the game's split. Your predictions as the last row, so the section adds
  up to your total (the check: 48 of 60). A watcher sees none.
- **Left on the bench** is kept at the end and archived (BenchSeason).
- **Castaways once over** opens on Everyone, Still in second; no Free.
- **Waivers once over** (waiver-view.ts `over`, `season`; waivers.tsx OverWeek): "Over · no more moves / <game> ended Ep 13", then
  "This season's moves", every logged move oldest first ("You got Ori · for Danny · after Ep 3"), each face opening its season; no
  window, order or free pool. How waivers work here stays.
- **Head to head's record header** says its rule once: "Won · lost · tied · a tie is half a win" (part 4's leftover: 2–1–6 over 3–2–4).
- **Left (the check's, not taken):** the castaway's sheet leads with their whole season (31.5) where the row says 22 for you (a "22
  for you · started 8 of 10" line, episodes tagged Started / Bench / Not yours); Castaways' "Season so far" once over ("Whole season")
  and a finalist's tag there; Waivers' section head is louder than its "Over" head; the season list grouped by episode; points-race's
  scrub (an episode tapped on the race shows the standings then: Standings already draws the race, so mid and final stay P).
- **Noticed:** the witness's W1 move log is the demo builder's ("trade" entries naming Danny, whom alex's lineups never held), so the
  waivers list and Your team disagree on Danny in the fixture only. Rivals' grid labels the cut "Playoffs" in dashes right above a seat
  that missed them (yours, 5th).

Checks: tsc; eslint on the touched files (each at HEAD's count); the unit files (see the hand-off), tests/team-season.test.js new;
scoring-shapes --diff --ref=c640c176: every read the same. No long checks: no scoring, rulebook or results read changed (the page's
words and a display field on the view's lines).

## 2026-12-21 · Lane 7, part 7 (1): Home's hero names the week under way (the redesign lane, session 56; BACKLOG 622)

From the main session's note (.session-loop/notes.md, 10:20 AM: the sports lane's part 48 saw "Tue 10:11 AM · All set for Wk 4" while
the week's game was live on the strip). Reproduced on sports-cats-world.js `--games=season --completed=3 --ann=2` and
sports-cats-live.js `--game=season` (both the sports lane's, borrowed from redesign-sports for the run and put back: they aren't on
`redesign` yet): "Up next · Tue 11:47 AM · All set for Wk 4 · Season league · Starts Ep 1 · 3 playing" over BUF–NE "Started 11:07 AM".
Frames: .ui-atlas/stories/l7-p7/hero-before|hero-after/season-ann/home.png. Impeccable alone (a small fix: the detector clean; a
degraded single-context critique).

- **Why:** a sport's week takes its first game's start as its air time (sports/slate.ts) and the schedule's window ends with that
  game, so a week whose later games are on read as over and Up next named the week after (production's NFL Sunday after a Thursday
  game; the fixture's week moved under it the same way).
- **The rule (schedule.ts onNow):** a week with a linked game in progress (sports_events in, not final; read in the schedule's own
  query as `underway`) is the one on now, live, never a later one; else upNext as before. Home's hero (both its reads) and the show's
  header (the space route) use it; the moves' nudges, the desk and the watch along's own reads keep upNext (nothing else moves).
- **After:** "On now · Wk 4", the season, Watch along; no plate, so no "All set". "All set" still needs a move that exists and is made
  (the plate's `asks`, part 6's rule). Unit cases: tests/on-now.test.js.
- **Left (BACKLOG 622):** under the live hero, On TV says "Nothing of yours on this week" while your week is on; the before frame's
  plate row "Season league · Starts Ep 1" (a sport held by the spoiler shield reads as before the start, and says "Ep" on a sport).
  Both the sports lane's to take at the merge.

## 2026-12-21 · Lane 7, part 6: the Games sheet's row for the kept tiles (the redesign lane, session 54; BACKLOG 622)

Intent (intent:articulate: l7-p6-games-intent.md), PFD (solve: l7-p6-games-pfd.md), Impeccable (shape: l7-p6-games-shape.md); the
check (Impeccable critique 26/40: l7-p6-critique.md; PFD evaluate 67/100: l7-p6-pfd-eval.md; a cold read: l7-p6-cold-read.md) and one
batch. Story: https://claude.ai/artifact/6ZJxAVLCEa4ib3QRATeTTy (the grid: version 14; the list 433 open to 397). Frames:
.ui-atlas/stories/game-types/l7p6-before|l7p6-after/<state>-alex|riley|casey/games.png and games-whole.png (mid, final, end, archived,
before, draft) and l7p6-before-short|l7p6-after-short/mid-alex|riley (games over before the season ends), on game-types-world.js
`--pairwise --pools --predict` with `settle --who=alex`; the shooter's new `games-whole.png` is the sheet's list scrolled through (the
phone grown to it), and the archived state opens the Archive group.

- **A fact a show's games share is said once, on its band:** "Finale next" when every game still playing on it is at the finale,
  "Every game starts Ep 6" (or "Games start Ep 6" when one already runs: the check's "20 games start Ep 6" made the eye count); the rows
  that share it drop those words. It opened 18 rows at the finale and 20 before the start.
- **One fact a row** (modules.ts, every view the hub's glance reaches: Home's plate, Tonight's card, the watch along): the gap to the
  seat just above; with nobody above, the tie with names ("Tied with Riley and Sam", "Tied with Riley and 2 more"), never counted ("tied
  with 2 others" named nobody); else the gap below. A pool's run says its unit ("5 episodes survived", the run alone when a named tie
  won't fit); a bank is "Bank 1,047 · 380 ahead of Riley", whole (lead.unit "bank"); out of a pool or a cut, "2 still in" beside the
  "Out" chip.
- **The finale's fact whole:** cardWords kept only the fact's first part (Nine Lives' "1st" beside "2 lives", The Market's gap gone).
- **Before the start, what the game asks** (modules.ts firstNightWords, now the watch along's first night too; first-night.ts asksWords,
  moved from live-games.ts): "First to 50 wins", "Pick 2 a night", "3 lives each", "Cut after Ep 7", "Playing Ada", "With Jordan",
  "Everyone starts with 500", "4 questions", "Rank who goes home", "Calls as the episode plays"; a game with nothing of its own says
  Join In's words ("Set your lineup each episode"), best ball "4 playing" (no lineup to set). asksWords' "points at the finale" is for a
  game with no team (Outlast's "Who wins?" scores nothing alone: Couch Cup said it, on the watch along's first night too).
- **A draft says whose turn** (hub-standing.ts draftTurnOf, GameStanding.draft: "Alex's turn in the draft"; "Your turn" stays the move)
  or, before it starts, the strip's words from the home read's draftSoon ("Waiting for Alex to start the draft").
- **An end says how it was won** (modules.ts endHowOf): "You won by 7 points", "Jordan won by 1 episode", "Riley won by $48", "Jordan
  reached 50 first", "You won with 1 life left", "You won · last one in"; head to head, co-op, couch teams and a pool's run by name alone.
  "you and You tied for 1st" (riley's Bingo Night: lifeWords took the first winner for you) reads "You and Alex tied for 1st".
- **Long Game says "Points at the finale"** mid-season and at the finale (it said "No points yet", then "Tied with Riley and 2 more").
- **The check's batch:** a game that needs you first under its band (one move a screen; Weekly Calls' move was 20th of 21: all three
  reviews); the won line in the row's one ink (the green chip says the win; bold white is a move's); the Archive's rows one fact, "Alex won
  by 7 points" with the finish a muted chip (PlaceChip tone "muted"), "Ended Ep 6 · " only where a game ended before the season's last;
  "your team was 2nd" dropped beside its chip; a lock's time kept whole ("8:00 PM"); a game's name wraps, never cut.
- **Names keep their case:** the archived couch-teams line lowercased its first name ("jordan and Sam won"); only "The couch" and "Your
  team" lower now. The draft world's "alex" is the draft fixture's data (its people are named in lower case; the zt_nd world's aren't).
- **Left (BACKLOG 622):** what wins you the finale ("You win if Jenna wins"), the season calls still alive, extras held, bench-left
  and this week's bounty or role aren't in the hub's read, so their Games cells stay partly built; Weekly goals and head-to-head picks
  still have no witness; the auction draft's budget ("$34 left") has no witness; Home's champion plate titles co-op "You and 3 more tied
  in Together" (riley, archived: Home's, not the row's); the draft fixture's lower-case names.

## 2026-12-21 · Lane 7, part 5: the watch along's chip, row and door for the pools and question games (the redesign lane, session 53; BACKLOG 622)

Intent (intent:articulate: l7-p5-wa-intent.md), PFD (solve: l7-p5-wa-pfd.md), Impeccable (shape: l7-p5-wa-shape.md); the check
(Impeccable critique 25/40: l7-p5-critique.md; PFD evaluate 62/100: l7-p5-pfd-eval.md; a cold read: l7-p5-cold-read.md) and one batch. Story: https://claude.ai/artifact/WkxSFefrDRzXzX8LqMQGVZ (the grid: version 12; the list 465 open to 433). Frames: .ui-atlas/stories/game-types/l7p5-before|l7p5-after/<state>-alex|riley/chip-W*.png, door-W*.png
(mid, final, before) and l7p5-end/mid-alex|riley (a short game over before tonight), on game-types-world.js `--pairwise --pools
--predict` with `settle --who=alex`; new: `--short` (W4, W5, W6, W8, W10, W12, W13, W15, W16, W18 and W20 end with Ep 5's results, so
Ep 6's watch along reads them over), and `settle` answers a bet with its stake, a ranking with everyone in order and a yes/no.

- **The answers door showed "–" beside every answer you'd made** (MarkedAnswer read you from the couch's list, which leaves you out
  until it settles): it reads your own copy (`mine`), as the row does.
- **Every question game's door ends on its standings.** A sheet's, a bank's, a ranking's, the calls' and a card's door is the card:
  its head, the game's own part ("Your answers for Ep 6", "Your bets", "Your ranking", the calls, the card) as a label under it, then
  "Standings" and the ladder in the game's unit (live-cards.tsx Card `own`).
- **A bank is its standing, whole:** the row "Bank 1,047 · 2 bets open" (it said "2 bets open · 40 on the line" and never the bank),
  the ladder "1,047" with no bars, each bet on the row with what it's on ("20 · goes home": two bets on one face read the same).
- **News first, else the standing,** on a question game's row: a kicker that only named what the faces say ("Your ranking", "Your
  answers for Ep 6", "Your calls") gives way to the standing ("3 points ahead of Riley"); news stays ("1 of 2 right so far",
  "Cristian went home · your 1st"); the finale named first ("Finale · bank 1,779 · 3 bets open").
- **What a waiting answer pays,** under its ask in the door: "Only one right scores", "Scores if most of us say the same", the pot.
- **A pool's extras:** the door says every extra each person still holds on its own line under the pick ("A buyback left", "1
  mulligan and a buyback left"); the row says the one that can save you tonight beside your pick (Home's rule, A11: a mulligan
  unspent, or a buyback on the last life).
- **A game over before tonight** (a short game, or a race won, Knockouts down to one): no tonight's picks, answers or calls; its row is
  the end line alone ("Riley won · you were 2nd", "The couch won"), its door the final ladder without "Early" (co-op's: the hearts and
  "The couch won"), and its chip comes after the games still playing.
- **A first night says what the night asks:** "First night · 4 questions", "rank who goes home", "everyone starts with 500", "pick 2
  a night", "3 lives each" (live-games.ts asksOf).
- **Group slots:** one line under the card's head, "Plus a tribe slot · yours is empty" (or "yours: Toka"), in the show's word.
- **The check's batch:** your answer named under each ask with what it pays on one line ("You: Cristian · Only one right scores";
  every waiting question says its payoff, "2 points if right"), the couch's answers in words once locked ("Riley: Jenna · Sam: Devin",
  never unnamed faces), "No answer" for none; one "yours" lift on every door (the pools' white rule went); "Your pick" and "Your
  answer" in sentence case, the pick's second line the extra that saves you tonight; a yes/no's row tag "Find an idol?" (it was cut
  "Anyone find"); places and bars only once someone differs (a bank of 500 each said "1st" for all), a bank at its start "New".
- **The extras choice (named, the default taken):** the check asked for Home's rule in the door too; the door keeps every extra each
  person holds (the data lover's tally, one tap down) and the row keeps Home's rule. The user can overturn it.
- **Caps for a short label only** (the main session's note, settled here): the sports watch along row's kicker was the caps label
  style ("ON YOUR SQUARE · 4–7"); it is now the show row's sentence case (13px, 500, muted), and DESIGN.md's type roles say so. No
  sports frame was shot for it.
- **game-types-set.js** matched `id: 'answers'` in the module groups before the module (the answers letters landed on points-race;
  caught before the commit): it matches a module's own line now.
- **Left (BACKLOG 622):** what changed this season (a bounty, a role) on the watch along; Weekly goals (objectives) and head-to-head
  picks have no witness game (their pages are missing too); others' "Not yet" in a pool after the lock (someone on their own pace may
  not have watched: the client can't tell); before frames for final, before and end (the baseline is mid only); Long Game's chip
  "Finale" mid-season (the check: read as the finale); head to head's end on the watch along (Rivals made short has no playoffs and
  its ladder disagreed with its row: no frame counted); co-op's first night (the before world's Together is already running); the
  extras' row cell (no seat holds a saving extra in the world: P).

## 2026-12-21 · Lane 7, part 4: the watch along's chip, row and door for the team games (the redesign lane, session 52; BACKLOG 622)

Intent (intent:articulate: l7-p4-wa-intent.md), PFD (solve: l7-p4-wa-pfd.md), Impeccable (shape: l7-p4-wa-shape.md); the check
(Impeccable critique 24/36, error recovery n/a: l7-p4-critique.md; PFD evaluate 65/100: l7-p4-pfd-eval.md; a cold read:
l7-p4-cold-read.md) and one batch. Frames: .ui-atlas/stories/game-types/l7p4-before|l7p4-after/<state>-alex|riley/chip-W*.png,
door-W*.png, on game-types-world.js `--pairwise` (mid, final, before) with `settle --who=alex`. New: scripts/dev-test/wa-glance.js
(each game's chip, row and ladder as the watch along's route reads them, without a browser).

- **The watch along says each game as Home and the reveal do.** The live read (live-games.ts leadOfLive) takes the hub's facts:
  episodes won counted (Weeks Won's row said "21 episodes won": its points), couch teams by the team ("0.5 points behind Jordan and
  Sam", 2nd, where it read a seat's 3rd), the cut with its episode ("1 point from safe · cut after Ep 6"), and at the end
  `togetherWords` (modules.ts, now Home's too): "The couch won", "Your team won".
- **Tonight first, during the episode** (LeadIn `tonight`): head to head on a bye "You sit out Ep 6" (not last week's loss); with a
  game "Level with Ada", "Up 3 on Riley" (the chip's word tied to a name); a game in stages names its stage tonight ("New draft · 2.5
  points behind Riley"); the finale is the episode you're watching ("Finale · 2 points behind Jordan", never "Finale next"; the
  finale is found from the season's episode count: most games read as mid-season at the finale); the first night in the game's own
  terms ("First night · cut after Ep 7", "first to 50 wins", "with Jordan", "you sit out Ep 6"); a game that ended before the episode
  "You won", "Jordan won · you were 2nd".
- **The door's ladder in the game's unit** (LiveGame `door`, LiveGameRow `shown`/`out`/`side`): head to head the whole ladder by
  record in one form from the first night ("0–0–0", "2–0–2") under "Standings · Won–lost–tied", no bars, and tonight's two lineups
  above it ("Tonight · Ada", no choice); episodes won "4 won", worth "$180", both without bars; a race's bars run to the finish, "First
  to 50" in the card's head; Knockouts a Live Red "CUT AFTER EP 6" rule above the seats the cut would take, seats already out last,
  under a plain gap, faded "Out"; couch teams a row a team ("You and Riley", the team's faces, its points), compare preset to the other
  team.
- **Before a point:** no places and no bars (the empty track on your lifted row read as a full bar), no cut line (it would fall on a tie).
- **Compare's preset, one rule** (the check's named choice, the default taken): the seat just above you on points, else one level with
  you, else the one below, among the faces shown; one seat to compare with is said ("Compare with Jordan"), not offered as a choice; a
  seat already cut is never offered. The user can overturn it for "your nearest rival".
- **A game that's over** has no "Early" tag and no compare.
- **The door's look scrolls the game up under the overview** (the last games' doors showed the bottom of the game before them): room
  under the stack while looking (watch-along.tsx). The overview's ground covers the pane's top padding (a card's words showed through
  above the chips). The row's first names are whole ("Sharo…").
- **Left (BACKLOG 622):** standings points beside head to head's record (the check's product-owner choice); "Out Ep 4" on a cut seat;
  the stage's own lineup in a game in stages' row and door; the cast rail's cut names ("Sharo…", its own component); the pools' and
  question games' chips, rows and doors; teams, co-op, weeks won and worth at the end (their games end with the finale, so the watch
  along never reads them over).

## 2026-12-21 · Lane 7, part 3: Home's plate and strip (the redesign lane, session 51; BACKLOG 622)

Intent (intent:articulate: l7-p3-home-intent.md), PFD (solve: l7-p3-home-pfd.md), Impeccable (shape: l7-p3-home-shape.md); the check
(Impeccable critique 26/40: l7-p3-critique.md; PFD evaluate 67/100: l7-p3-pfd-eval.md; a cold read: l7-p3-cold-read.md) and one batch. Story: https://claude.ai/artifact/GD7XXZXDB4QzL7FJN4Q6oc (the grid: version 10; the list 512 open to 500). Frames:
.ui-atlas/stories/game-types/l7p3-before|l7p3-after/<state>-alex|riley/home.png, on game-types-world.js (mid, `--pairwise` at before,
final and end) with `settle --who=alex` (new: every move Home lists made through the app's routes).

- **Nothing due, the plate says how you stand.** "All set for Ep 6" (or "All set for the finale", "Nothing to set for Ep 6" where no
  game asks) with your games under it inside the plate, a row each: the full name in bold, its glance under it in the game's own unit,
  three at most, then "and 10 more games" (the Games sheet). The couch's count ("3 of 4 lineups set") left the plate.
- **The order:** what can still be lost first (below the next cut, down to the last life: a pool's or the couch's), said in a word in
  Live Red before the muted glance ("Last life · The couch has 1 life left", "At risk · 1 point from safe · cut after Ep 6": the
  check's named choice, (b), taken as the default; the user can overturn it for a red sentence); then games with a standing; then games
  still waiting to start; a game you're out of last, quiet (nothing left to lose). No tick on "Nothing to set" (no move was made).
- **One game** keeps the decided form: its glance the title, its name under it. **Every game waiting on one episode** says it once:
  "13 games start Ep 6", never the same row three times.
- **The glance words match the bell and the slide:** head to head "Lost to Riley by 2 points" (it was "Riley won by 2", read as Riley
  winning the game), worth "Worth $106 · $74 behind Riley", Knockouts "1 point from safe · cut after Ep 6"; at the end a co-op game
  "The couch won" (it was "You and Jordan and 2 more tied for 1st") and couch teams "Your team won" / "Jordan and Alex won · your team
  was 2nd" (it was "You and You tied for 1st"). The Games sheet's rows read the same words.
- **The champion plate holds its height:** your wins first, tallied in the title ("You won Couch Cup and 3 more": the check found three
  wins hidden in "and 9 more" while two losses were named); faces only for the games it names, one row; each line opens its own game
  (every line opened the title's); lines wrap, never cut; "and 9 more games" opens the Games sheet, as the set plate's count does.
- **Left by the check (BACKLOG 622):** the bigger plate lifts the show's name onto the host's face (the art isn't re-anchored); a row
  carries more facts than a glance needs ("tied with 2 others" says nobody); riley's end Home stacks the champion plate over a near-empty
  "Up next · ZT Traitors"; riley's final Home leads with ZT Traitors (the soonest airing, a show riley only follows), so the finale plate
  never shows: the hero rule (Home's round) is the user's to revisit.
- **No move Home can't let you make:** a market or a cap where nobody free fits your money makes no "Fill a spot" (The Market left
  alex $8 with every free player at 17 or more; the claim route refused every pair). action-items.js asks BudgetLogic.moveProblem.

## 2026-12-21 · Lane 7, part 2: the reveal's game slide for the team games (the redesign lane, session 50; BACKLOG 622)

Intent (intent:articulate: l7-p2-slide-intent.md), PFD (solve: l7-p2-slide-pfd.md), Impeccable (shape: l7-p2-slide-shape.md); the check
(Impeccable critique 24/40: l7-p2-critique.md; PFD evaluate 64/100: l7-p2-pfd-eval.md; a cold read: l7-p2-cold-read.md) and one batch.
Story: https://claude.ai/artifact/9Mc6P9CCPrsReDKnJ7v3bR (the grid: version 9). Frames: .ui-atlas/stories/game-types/l7p2-before|l7p2-after,
mid-alex, mid-riley, final-alex, end-alex, beats-N.png, on game-types-world.js `--pairwise`.

- **One night, two sizes.** A team game's night is read once on the reveal's part (`night`, episode-view.ts nightOf) and said by both
  the bell (head + body) and the slide (head big, the standing under it, the detail below). "Carter went home" in Live Red on the
  slide, as the bell says it (part 1's open note: the slide's "You lost Ori" goes, everywhere a whole team's night is said).
- **The head's order:** you were cut; one of yours went home; you're below the next cut (Live Red, "1 point from safe · Cut after Ep 6");
  head to head's game; where it left you. The last episode never says "Still": "You finished 2nd", "You won", "Your team won". The
  finale that crowns the show's winner sends nobody "home": a whole team keeps "Linnea finished 5th". A seat already cut: "You're out".
- **Each game in its own unit, the ladder too:** a race "29 points to the finish"; weeks won in episodes won (the ladder 4, 3, 3); worth
  in dollars ("$106 · $74 behind Riley", the ladder in $); couch teams a ladder row a team named by its people ("You and Jordan"),
  your place your team's; Knockouts' next cut a Live Red rule with "CUT AFTER EP 6" in its own room, the cut seats faded "Out".
- **Yours, quiet, below:** a starter a row (40 px face, full name, why with each moment's points, the points at one right edge with
  the ladder's, a minus in Live Red); "Also started" once over the couch's faces who started them too; what no row carries
  ("Predictions +2") so the rows add up to the night; the bench's best faded, said as the pass it cost ("Starting Ori would've passed
  Jordan", a race's too), else "On your bench"; best ball's "Not counted", one who went home greyed ("Went home · not counted").
- **A replacement owed** (waivers' question 2): "Replace Carter by Thu 8:00 PM", the window's close in the phone's time, ink, never a
  button (the slide's tap goes on); "Nobody's free to replace Carter" when nobody is.
- **Head to head's body:** where it left you, then the score: "Down to 5th · You 1, Riley 3" (the record is the ladder's).
- **A lineup shared across games shows its rows once** (the cold read: the same rows six times read as a stuck reveal): later slides say
  "Same lineup as Lineup League" with the faces. The check's other choices, taken with defaults: the bench row stays faded when it
  cost nothing; Couch Cup keeps its team's faces; the slide's empty foot stays empty.

## 2026-12-21 · Lane 7, part 1: the bell's night for the team games (the redesign lane, session 49; BACKLOG 622)

Intent (intent:articulate: l7-p1-bell-intent.md), PFD (solve: l7-p1-bell-pfd.md), Impeccable (shape: l7-p1-bell-shape.md); the check
(Impeccable critique 26/40: l7-p1-critique.md; PFD evaluate 63/100: l7-p1-pfd-eval.md; a cold read: l7-p1-cold-read.md) and one batch.
Story: https://claude.ai/artifact/7mbgkHXqCsCLtaAX7dZzjy (the grid: version 8). Frames: .ui-atlas/stories/game-types/l7-before|l7-after/mid-alex|mid-riley/bell.png, on game-types-world.js `--pairwise` at mid,
written through the reveal route (`notices`).

- **A team game tells its night at your reveal, as pools and question games do** (the eye, the nights' key): the news, then the
  standing, two facts at most. Words are the reveal slide's: "up to 2nd" / "still tied 2nd" / "down to 3rd", "+3 points · 1 point
  behind Jordan", "No points" for a night with none.
- **Head to head leads with the week's game, its margin in points** ("you lost to Riley by 2 points"), then where it left you and the record.
- **One of yours going home is "Carter went home"** (the pools' words), never "you lost Carter" beside head to head's "you lost to"
  (the check's first fix; the reveal slide keeps its own "You lost Ori" in Live Red for now).
- **The bench is said only as the pass it cost:** "Starting Ori would've passed Jordan", when your best bench player in for your lowest
  starter passes the seat just above; never in a couch-teams game.
- **A game counting something else says its own:** "3 episodes won · 1 episode behind Jordan" (weeks won's gap names episodes on every
  view now), "+1 point · 29 points to the finish", "Team worth $106 · $74 behind Riley"; couch teams say the night's points alone.
- **A stage's end is a night of a game still going:** "Cut & Redraft: Jordan won the Guillotine / You were 4th · New draft starts Ep 5",
  the eye, never the trophy or "final results" (it was "Jordan won Cut & Redraft · Guillotine / final results").
- **Not taken (the check's one choice):** ordering the bell's rows by how much happened, or folding nights where nothing moved.

## 2026-12-21 · Tonight, round 2: the show's night, every game card on Games (the redesign lane; BACKLOG 623)

Intent (intent:intent, intent:organize: tonight-r2-intent.md), PFD (solve: tonight-r2-pfd.md), Impeccable (shape:
tonight-r2-shape.md); the check (Impeccable critique A 23, B 26, C 22, D 24 of 36: tonight-r2-critique.md; PFD evaluate today 41,
A 70, B 64, C 56, D 74 of 100: tonight-r2-pfd-eval.md; a cold read: tonight-r2-cold-read.md) and one batch. Story:
https://claude.ai/artifact/B8qHdJZXAyWag12k86P9Mu. Frames: .ui-atlas/stories/tonight-round/<stage>-<who>/, on
tonight-round-world.js (Survivor 51 as it happened, Below Deck 13) through tonight-round-shots.js. Mocks only: the user picks first.

- **Tonight's job, in order:** which episode you've watched and what's next; what's due (the strip, unchanged); where the couch is;
  the last episode from its recap, a swipe back through the ones you've watched and never past your mark; its moments; the season;
  one line about your games ("1st in 4 of your 5 games · 2nd in Best Ball Bash") that opens Games.
- **Games is the one home for every game card:** placement cards lead once a game ends (until archived), then each game's card and
  its night (what Tonight's "Your games after Ep N" held), the couch's games, joining and starting. Nothing is lost: the intent's
  table names where each piece of today's Tonight goes.
- **The strip comes before Watch along** (the check, all three): what's due outranks the next airing.
- **Watch along always says when it opens** ("Watch along · opens Wed 8 PM"), and is the screen's one yellow only in the hour before
  airtime with nothing due (the cold read: a bare "Watch along" read as "now").
- **Every recap card keeps a headline,** a story show's being its write-up's first clause when the research gave none (Below Deck).
- **A show nobody leaves draws no leavers, no "Nobody left" tile and no season block** (Below Deck): its recap carries the night.
- **The couch is named wherever faces are small** ("You, Riley, Jordan and Casey are on Ep 8 · Sam is on Ep 6").
- **Recommended, for the user's pick:** D, the season line, with A's plain words and named faces, B's winner cover after the finale
  and C's season block and stats at the foot. The scores disagree (the critique ranks B first, PFD ranks D first, the cold read picks
  A for grandma and C for the stats fan), so the story shows all four whole.
- **The user's choice, named:** the headline's case. The episode headline is a sentence in the broadcast caps, as today's Tonight
  sets it, against "a sentence is never caps". A short caps headline with the sentence under it, or long headlines allowed in caps.
- **The user's pick (2026-12-21, about 11:30 AM, relayed by the main session):** A, the couch-first Tonight, with parts of the others:
  B's rosters and greyed Gone faces, the final order, A's couch reactions, the stats leaderboards, a better trivia and a top bar for
  several leaving at once. An A 2.0 is mocked in motion in rfl-reddit (branch tonight-motion) from A's plain answer line and named
  couch row; this lane builds it once the user approves it. The headline's case: a short caps headline with the sentence under it
  (the main session's call; the user can overturn it). Tonight's card cells leave lane 7's list.

## 2026-12-21 · Lane 6 (sports), part 35: release 1.1's NBA list

The NBA live test's list (notes.md, 2026-12-21 1:00 AM; story https://claude.ai/artifact/SYJB2wLXwR9jiuAJBidewE).
- **One start word a sport:** tip-off, puck drop, the first pitch, kickoff, from make-game.ts startWord (the live test's, so there's
  one); a verb says "starts" for every sport ("each player locks when his game starts", "Starts in 6 min"). A test reads every string
  under src/ with TypeScript's parser and fails on a typed kickoff; a football-only line says "start-word: football".
- **A locked square answers:** the cells stay one grid of buttons (a board reads as one control), a square nobody holds says
  "nobody's" after the lock, and a tap says why ("Nobody's square · locked at tip-off"), yours "Your square". Impeccable (harden):
  every tap answers.
- **A team's game from a league page has a way forward:** Pick a few is a This game square beside Squares; in Every kind of game a
  game made for a team's games plays, its button "Set it up on Hornets games", never a dashed dead end.
- **Words pay as the game does:** Pick a few's gallery says "three points for each one who tops the game (a tie pays each)", as its page
  and the engine do.
- **The sheet names the game's week** on This game (Sunday's game is Week 9, not the next week's start); the other chips keep the next
  week to play.
- **A count is the whole count:** a week's Pick'em says all 53 when the pack lists 16 (the pack carries each episode's count).
- **A percentage reads as one:** FG% 40.9%, never 0.409 (impeccable clarify). Baseball's AVG stays a rate (left as it is).
- **A tie said once** (the main session's "Tied 1st with Alex"): the chip says "Tied 1st" (a small muted Tied), the fact names who
  ("With Alex", "1 point behind Jordan · with Riley"), one line joins them "Tied 1st with Alex". This replaces l1-views-shape's
  "never tied above the chip": the chip said "1st" over a row naming who shares it.
- **Left as it is:** How it plays for a team's game opened from a league page keeps the league's week words; the tie isn't shot.

Checks: tsc, eslint (style baseline) on touched files, the sports unit set 1,015 pass, 1 skip (1,009 at 1faa8663 + 6 cases).
No long checks: no scoring, rulebook or engine-scored results read changed.

## 2026-12-21 · Lane 6 (sports), part 36: a game's own plate, its sport's own numbers, and the mid-game reveals

Part 35's noticed items and the main session's 2:40 AM note (story https://claude.ai/artifact/TN5QVeUTS8XCjeY3yQ9PFA).
- **A game's plate never runs past its own span:** a one-game game on a team's season names its own game ("IND @ LAC"), never the
  season's next ("IND @ LAL · First game Mon"); the wrong team was the wrong game, not a city mix-up. A team's game "Starts".
- **Each stat says itself as its sport says it:** the format lives on the stat (StatDef `shows`), never a list of keys in a view:
  ".300" for baseball's averages and hockey's SV%, "40.9%" for a percentage, everywhere a value shows (a categories week's FG% too).
- **A matchup's one game is described as one game:** How it plays opened from a league page says "Just this game", "Before the
  game"; impeccable (clarify) confirmed the three word changes as they stand.
- **"Hidden" only while it's hidden:** a one-game page asks the score's own hold (useOneGameOpen); shown, a game whose points come at
  its final says "Points count at the final."; while unknown it says nothing.
- **Grid letters moved only with frames:** slate and squares reveal mid B, live-line P (no line for your call yet); fresh-picks'
  letter is the shows' too, so its sports frame is recorded and the letter stays.

Checks: tsc, eslint (style baseline) on touched files, the sports unit set 1,017 pass, 1 skip (1,015 at d52856ad + 2 cases).
No long checks: no scoring, rulebook or engine-scored results read changed (display and words only; scoring-shapes the same).

## 2026-12-21 · Lane 6 (sports), part 37: a player by surname and number everywhere, the stat a pick is about, how a call stands

Part 36's left items and the main session's 3:15 AM note (story https://claude.ai/artifact/VVVecTeUtnChDLaqgNfSSQ).
- **The Players tab is a list of players** (the main session): rows by surname and number ("Doncic #77"), no initial, searchable by
  the full name; a long single surname steps down a size rather than break mid-word.
- **A pick shows the stat the game is about** (impeccable shape): one line under the pick's name and number, "87 yds · 1st", upright
  figures (the italic face is for points scored), the leader bold, columns 76px so it never wraps; at the final above the +3 or dash;
  only while the score is open to you, never while held. Rank shows: a pick is right by topping the stat.
- **How a call stands is said one way:** the glance's words ("You're winning · Eagles up 4", "Your pick: Over 41.5 · 10 so far") on the
  Games row, the matchup hero and the one-question page, from one function.
- **A final says its own result:** squares by its board ("You won the half · 1 point"), a finished game's recap card by its winner
  ("Jordan won"); held, "score hidden" (the shield's word), never a stale "digits drawn"; nothing settled at a final, "settling".
- **Grid letters moved only with frames:** live-line reveal mid B; squares games and home final B; slate door final B.

Checks: tsc, eslint (style baseline) on touched files, the sports unit set 1,019 pass, 1 skip (1,017 at 25afdc97 + 2 cases).
No long checks: no scoring, rulebook or engine-scored results read changed (display and words only).

## 2026-12-21 · Lane 6 (sports), part 38: a sheet of calls says its calls

The answers module's sports row and the grid's thin views (story https://claude.ai/artifact/DW4riHJwvTZBCQVKYo1jta).
- **A sheet on one game says its tally, never one of its picks:** "Your 3 calls in" ("2 of 3 calls in" with one skipped), then "2 of 3 right ·
  1 waiting" in the answers glance's grammar; the settled count only once your own clock reaches the final, so nothing past your moment shows.
- **Every call gets its chip and its line:** the chip's row has one chip per call (the side and how it stands, the top player's stat and rank, the
  total so far), and the card has one line per call with the total's bar. Both use the Calls row's list, so the two never disagree.
- **A sheet places you by all its calls,** at your moment as at the final, never by its winner alone.
- **Beside picks, a squares final says who won** ("You won the half"); its points belong to the board and read as the picks' beside a tally.
- **No push for how a live call stands.** It would buzz every lead change and say the score past the shield. A push belongs only where a call
  settles before the final (an Over passing its line, a part's winner at its end), told only to someone who sees the score, as a squares pay is.
  Decided, not built (the grid's D).

Checks: tsc, eslint (style baseline) on touched src files, the sports unit set 1,028 pass, 1 skip (by the glob; 0 fail). scoring-shapes --diff
--ref=HEAD: every read the same. No long checks: no scoring, rulebook or engine-scored results read changed.

## 2026-12-21 · Lane 6 (sports), part 39: one week, and a sport's reveal in its own words

The main session's week note, then the grid's thin views (story https://claude.ai/artifact/GrnU2Tgrsfv4vZQBLh9VrV).
- **A game's week has one source, the league's calendar** (league-now.ts weekAt). Every screen reads it. A calendar that can't be read gives
  the date, never a week counted from a team's first game (that count made "Week 3" beside "Week 12").
- **A sport's season reveal says the shield's words:** "Show Week 4's results?", "Your games' results for Week 4, just for you.", "Show
  results" (impeccable clarify: the button names its action, and the question already says nothing shows until you answer). The week is
  named by its own name, never "Episode 4". A sport has no "Nobody went home" beat.
- **A categories week is told by its categories:** the result ("You lost to the middle"), how many you took and your record in categories, over
  the page's strip. It never shows a margin or the starters' points, which a categories game doesn't have.
- **A squares game's last pay is "the final score"**, in the push and on the screens. "You won the final" read as winning the game.
- **Early-settle push (built next part): came true only.** A call that came true early is news. One that failed comes with the final's line.
  Lean, not yet built.

Checks: tsc, eslint (style baseline) on touched src files, the sports unit set 1,030 pass, 1 skip (0 fail). scoring-shapes --diff --ref=HEAD:
every read the same. No long checks: no scoring, rulebook or engine-scored results read changed.

## 2026-12-21 · Lane 6 (sports), part 40: a call that came true is told, and categories on the watch along

Part 39's left list (story https://claude.ai/artifact/PuDuXXN8wyLsDdQhZBwZUG).
- **A call that comes true before its final is told, and only one that came true** (part 39's lean, confirmed). An Over passing its line, or a
  part's winner at its end (the 1st half, the first 5 innings), is told to the people who made that call and see the score, once per call:
  "Your call came true: Jets won the 1st half" over "Eagles at Jets · 10 to 7", and "Your call came true: Over 41.5" over "Eagles at Jets · 45
  points so far". One that failed comes with the final's line. A game that runs to the end (the 2nd half) and a whole game's winner settle at
  the final. Someone behind live on their own clock gets no push: the line waits in their bell until their clock reaches the moment it came
  true. Impeccable clarify: one sentence shape for both kinds, parallel to the final's "You were right: Over 41.5".
- **When a call is settled is one rule** (lib/sports/call-settle.ts), read by the push and by the watch along's ticks, so they never disagree.
- **A categories game on the watch along says its place and the latest week in categories**, in Home's words ("1st" · "Lost to the middle ·
  took 2 of 9"). Its door's card shows your record in categories over that week's strip, never a points table it doesn't have. This week's
  categories so far aren't shown until its lines can be read live; nothing is guessed. Impeccable shape, then one critique round: the
  row's caps kicker (every game row's) and the empty court block a basketball game draws without plays predate this part; noted, not
  changed here.
- **A sport's reveal asks for your GIF by the week's own name** ("Add your GIF for Week 4"), as its opener names it, never "G 4".

Checks: tsc, eslint (style baseline) on touched src files, the sports unit set 1,038 pass, 1 skip (0 fail; 8 new cases). scoring-shapes
--diff --ref=HEAD: every read the same at each slice. No long checks: no scoring, rulebook or engine-scored results read changed (a push
reading the live score and a glance read moved into a shared module).

## 2026-12-21 · Lane 6 (sports), part 41: a part game's final keeps its plays, the empty court says the game, and roto says roto points

Part 40's left list and the main session's 4:15 and 5:35 AM notes (story https://claude.ai/artifact/JG5nj7wcE3bF5FWoLqkSfM).
- **A "1st half" question settles at its final** (d465f850): the plays a part is scored from are kept when the game ends (finals.ts
  partReads by settings.gamePart; cache.ts passing the provider's plays through). Before, none were, and every part question went back
  to unsettled once its game was final. Release 1.1 carries it; finals within 25 hours heal by themselves, older ones by
  scripts/backfill-part-plays.js on a branch first (the user's call for production).
- **A half that ends level has no winner and doesn't count**: "No winner · it doesn't count", counted neither right nor to go, so
  "Bills at Chiefs · 3 of 4 right" under its final, never "1 to go". After a final a pick still to settle says "settling" on every row
  (matchupWords' `final`), as Home's plate already did.
- **The watch along's empty court says the game** (the main session's brief, impeccable shape then critique): before the first play a
  quiet card at the strip's own height, the matchup ("Lynx at Liberty") over its start in the sport's word ("Tip-off 8:07 AM"); on with no
  plays in, how it stands ("Lynx lead 61–58 · no plays in yet"), the score only where it's shown; football's field at rest says the same
  in its head. Kept from the critique: the start time beside the header's STARTS (the brief asks for the start word; the header's caps
  don't say it).
- **Roto says roto points wherever its lead is read**: "1 roto point ahead of Cy" (the composer's unit for rank.by roto). Its door says
  "1st of 3 · 22 roto points" over your place in each category (the page's strip), never a bare table of totals. A baseball game on with
  no plays says ESPN's "Top 5th" in the header, never "Starting".
- **Categories live is next**, not built: a live week's categories need its lines, which are the plays added up; the stand-in writes no
  basketball plays. A small basketball play feed in fake-espn.js on the bench's athletes is worth it (h2h's live line is S4's
  most-watched view).

Checks: tsc, eslint (style baseline, pruned 9 to 6 on live-strip.tsx) on touched src files; the sports unit set 1,041 pass, 1 skip (0
fail); scoring-shapes --diff --ref=HEAD every read the same at each slice. Long checks once, on d465f850 (golden, blind --bots, the
rehearsal against e16916cc): passing but for Below Deck's environment and blind's known trivia item.

## 2026-12-21 · Lane 6 (sports), part 42: the header before the start, and categories live

The main session's 7:00 AM note, then part 41's left list (story https://claude.ai/artifact/BgARZYqWeCsF2484rv8Xxk).
- **Before the start the header says the start, never "Live"**: "TIP-OFF 8:30 AM" over "Not started", for every clock mode (a game
  not begun is given a live clock; the small word read the mode). One rule, watch-header.ts headerWords, with its unit cases. The
  empty court's card still says "Tip-off 8:30 AM" too; kept, as part 41 kept it: the header is the one that stays.
- **A categories game says this week so far while it's on** (impeccable shape, then critique on the frames): the chip keeps the
  season's place; the row and the door's card say this week, the count always yours as "took" is (part 40's check: a bare count after
  "lost to" read as lost): "Winning 5 of 9 against Bo", "Losing to Cy · taking 4 of 9", "Level with Bo · taking 4 of 9", and "Level
  with Bo in all 9" before a category moves. The door: "This week so far:" over this week's strip, in place of last week's.
- **Read apart, never counted**: the engine's walk still leaves a week in progress out (a week is decided at its last final);
  MatchupLogic.weekSoFar reads it from the lines so far with the walk's own pairs, for the views alone.
- **Behind live the door says what waits**: "This week's categories show when your clock reaches the final" (roto: "Roto points
  show"), never "Points show" for a game with no points. This week at your moment is the next step, not built (the server's lines
  are live's).
- **The stand-in writes a basketball game's plays** (fake-espn.js basketballPlays, ESPN's shape) and a box, on the bench's cast, so a
  live line is the plays added up as on ESPN; the server keeps live lines only with a box score.

Checks: tsc, eslint (style baseline) on touched src files; the sports unit set 1,046 pass, 1 skip (0 fail; 5 new cases);
scoring-shapes --diff --ref=HEAD every read the same at each slice. No long checks: the engine change is a read nothing scores from.

## 2026-12-21 · Lane 6 (sports), part 43: categories at your moment, Home's row, and the shown mark

Part 42's left list, then the main session's find (story https://claude.ai/artifact/3BtD9rUCAYwgjMHPYSYNQH).
- **Behind live, a categories game says this week at your moment** (impeccable shape, then critique on the frames): the same words and
  places as live ("This week so far: Winning 7 of 9 against Ann"), no "at your moment" tag. Everything on the watch along is at your
  moment already, and the header says how far behind you are. Before your first play: "Level with Ann in all 9". While the read loads,
  or for someone who may not read the week, the hold as before, never live's.
- **Who may read a week at a moment**: someone shown everything; someone hiding scores only for the week after their mark, with no
  other game of it begun and held. A week behind reads nothing (never more than you've reached).
- **The read is asked per play reached, not per tick**: the moment asked is the last play's (reachedAt), so a categories game costs
  one read a play behind live.
- **Home's categories row says this week so far** for a viewer shown everything, the watch along's words with the live dot.
- **Showing one game reveals that game** (the main session's call, 2026-12-21): the season mark moves toward its week only through
  weeks whose begun games are all shown or aged out of the hold window, never past a game still held. The user's 2026-12-07 rule
  ("Earlier weeks show") still ages earlier weeks out; this closes a held game inside the window. Production has the old move.

Checks: tsc, eslint (style baseline) on touched src files; the sports unit set 1,064 pass, 1 skip (0 fail; 18 new cases);
scoring-shapes --diff --ref=HEAD every read the same; check-sports-couch.js --api's Show the score case passes (3 unrelated cases
fail). No long checks: nothing scores differently.

## 2026-12-21 · Mid-game calls, the design round (mocks; the user picks the look and the count)

Story https://claude.ai/artifact/9eRXh33fGBz29DS5BkG7QR; the whole round: docs/design-round/midgame-calls.md. Intent (the three carriers), PFD
solve (R1 to R5), Impeccable shape and delight, motion-design; then one check (critique, PFD evaluate, a cold read), one batch, one look.
- **The app's questions have two answers,** a drive's asked as "Do they score on this drive?"; four endings stay a person's to ask.
- **A total to reach, never a part's own number:** "J. Williams has 45 rushing yards. Gets to 60 by the end of the game?"
- **Nothing likelier than two in three is asked,** and a target is the round number nearest to even.
- **Nobody's answer shows before yours is set;** you can switch for two seconds, and then theirs show.
- **Not answering isn't a state:** no mark, no "missed", not in the tally.
- **The app's never wear yellow;** a person's call does, with their face and name, and quiets the app for 10 minutes.
- **Never over the field, not even on its way out:** only the player's face goes up to Calls, along the right edge.
- **Its time left is a line that shortens,** no digits, no colour; four steps under reduced motion.

Checks: tsc, eslint (style baseline); the full unit set 3,531 pass, 2 skip, 0 fail (new: tests/midgame-questions.test.js). No long checks: nothing
in the app changed.

## 2026-12-22 · Lane 6 (sports), part 64: watching late never tells you how it ended; a categories week says what it counts

Story https://claude.ai/artifact/8a7ffmMp7CBX6UmtzJktw2. Impeccable: clarify on the behind lines and the last week's, critique on eleven frames (a cold reviewer:
24/40, no P0; five of its six P1s fixed whole and the season table's by its counts, seven of its thirteen P2s and P3s; the detector found nothing).
- **Behind on your own clock is a delay you chose**, so holding off doesn't undo it (the main session, from the user's rule of 12-20): picks and Squares wait as a
  holder's do; a game scored by stats counts the game at your moment, since its points can be told part-way.
- **While you're watching** (the clock running, or left under 15 minutes ago) the whole season stands at your moment, as the watch along has it, so the two never say
  two numbers. **Paused and left, or walked off with the clock running,** it holds its own game where you left it, and no other.
- **A held Prop sheet shows what you said**, in the place of a table of dashes.
- **Two games behind at once** each stand at their own moment.
- **Shown, or reached, everything comes back** by itself.
- **The page says where you are**: "At Q2 6:10, 20 min behind" in place of the week's next start, and a week's picks "You're behind on Bills at Chiefs", places "once
  you've caught up". Not "1 result hidden": that's the shield's.
- **While points are held, a table's names are you, then by name.** The order was the result.
- **No place before anything counts**: "3 playing", never "T1 of 3 · 0 points".
- **A categories week is its categories**: 2 and 7 under the faces, the strip under them, the numbers further down. A player's line stands where another game has his points.
- **A categories season's squares say how many each took**, green for a week won, since the season is won on those. A tie counts half, and is said to.
- **What the last week asks is under who you play**, in words that name the season: "You win the season only if Cy slips". The watch along's row says it only when it's a
  count you can reach ("Behind Bo · 2 of the 4 you need"); who must slip is the door's to say.
- **At a final, the header has the score**, so the points by period have no total; the chip has your place, so the row says what decided it.
- **Nobody of your own to play** says so and names whose middle you're against, never "Odd one out".
- **A first line says how you win**, never a list of positions.
- **A check that compared nothing isn't a pass.**
- **Letters:** categories, slate and squares to built; the bracket's eleven are a tour's, parked.

Checks: tsc, eslint (style baseline) on touched files; the full unit set 3,914 pass, 0 fail, 2 skip; scoring-shapes --diff --ref=d69a2d79 every read the same;
real-leagues-same.js and compare-totals.js on prod-2026-12-20 against d69a2d79 the same; check-season-behind.js with cards on and off, check-picks-behind.js with cards on.
Trying the changed checks also ran a rehearsal from prod-2026-11-20 (every invariant holds, 1,296 reads the same) and blind.js on The Challenge 41 (125 of 125 games played
through). No golden: nothing scores differently. Trying blind.js on an empty choice wrote over The Challenge 41's last report in rfl-tapes, so that run made it anew; an empty run now
stops before it writes.

## 2026-12-22 · Lane 6 (sports), part 63: he never played, so nobody wins on him; one name; that game first

Story https://claude.ai/artifact/U5Rxxoa7U5gWnRsvF6dQga. Impeccable: clarify on the called-off words, critique on seventeen frames (a cold reviewer and the
detector, apart: 26/40; two of its four P1s left for part 64), polish on what it found.
- **Off for everyone when a named player never got into the game**, as the main session decided. Between two named, one is enough. The most of a side stands.
- **Who got in is a positive fact, never "didNotPlay".** ESPN's flag misses most of the inactive (84 in one NFL week, 513 in another). A link to someone's numbers
  on its list of the game held against the league's snap counts over two weeks: 2,888 of the 2,891 linked had a snap (the other three's names match nobody
  there), and nobody unlinked did. MLB's box had all 452 of a day's.
- **A list that can't say, doesn't.** College football links only who's in the box score, so its questions settle as they did.
- **With no line at the final, the phone waits for the server** before it says right or wrong: only the server knows whether they played.
- **"Called off" is one phrase everywhere**, with who; "no points either way" once, on the question's page and in the bell. A half tied stays "No winner".
- **A week's picks are "Week 12 picks", always.** "This week's picks" read well until the next screen said another name.
- **"Who wins the 1st half?"** over "Who scores more in": shorter, and the lists had it.
- **The reveal's last button is yellow**, on shows too: it's the one thing left to do.
- **`?on=` puts that game first and hides nothing.** On a team game its score and yours in it; on picks its row leads the week.
- **A head-to-head pick'em's page leads with the race**, the count under it, a final's score beside what it did to the race.
- **Over and seen, a game's watch along isn't the page's yellow.**
- **The final week's ask comes before last week's result**, on a row and on the page.
- **Letters:** Tonight doesn't apply to a sport's modules (its league's Games tab and Home are where its games show), nor a list to an archived game. The
  bracket's eleven are a tour's, parked.

Checks: tsc, eslint (style baseline) on touched files; the full unit set 3,901 pass, 2 skip, and one cards test that failed beside the long checks and passes
alone (18 of 18); scoring-shapes --diff --ref=67884a17 every read the same. Long checks, at 7e59d463 against 67884a17: golden.js 118 games and 14,140 reads every one
the same (Below Deck 11 and 12 couldn't start a game in this lane's database, as before); blind.js run --bots The Challenge 41, 125 games, 124 played through (its one
problem BACKLOG 571's trivia bot, as before; the run stops at The Challenge 40, not loaded here). season-forward.js rehearse from prod-2026-11-20
(Episodes 10 to 13): every invariant holds, 1,296 reads every one the same. **From prod-2026-12-20 it compares 0 reads and still passes:** that backup is past Survivor 51's
finale, with no episode left to play. Use a mid-season backup (2026-11-20, 2026-12-02).

## 2026-12-22 · Lane 6 (sports), part 62: nothing chosen is white; the lists say his yards; the last week, then who won

Story https://claude.ai/artifact/2Li5qCL3zQeupFLWUuebY4. Impeccable: polish on the chosen things, clarify on the season's first weeks and the ends, critique on
fourteen frames (a design reviewer and the detector, apart: 24/40; two of its three P1s and two of its P2s fixed; the third P1 was the test
world's numbers).
- **Chosen is a lift with a white rule, on every sports screen**, a filter or a tab at 3 px corners so the rule reads. An ink button is an
  action, not a choice; the draft's last page has one thing to do, so that's the yellow.
- **The Players tab never shows a rule nobody can meet.** Under three games in, it ranks on what's been played. Before anyone has played it's
  last season's, said over the list and on its When button. A pick's own list never falls back: a number there reads as this season's.
- **A player's yards so far are said wherever the pick is**, never Right or Wrong before the final: yards can go back.
- **The week, then the season.** The last week's slide says what the week came to; only the end slide says who won.
- **A drafted team where everyone scores is a lineup**, on the reveal: nobody in it is "In" or "Out", they've points.
- **Over is over, on the watch along too:** Won, or your place, and who won by how much. "Behind" is for a race still on.
- **A team's game is read through your mark, so only the game itself can hide it**; a week of picks still counts each hidden game.
- **Expected to start** is each place's first on the depth chart who isn't out. Hockey's power play and baseball's pitchers aren't read.
- **What waits on you comes before what's on**, on the league's Games tab: a matchup as a longer game does.
- **Decided by the main session (2026-12-22; the user can overturn it), built in part 63: a player who never played voids the question** for everyone,
  no points either way, its card saying why ("Called off · Maye didn't play"). He played at all, then left hurt: it stands on what he did. Who has
  more, between two named: off if either never played. The most of a side, anyone in it: it stands, and whoever picked him gets nothing.
  Today "or fewer" wins, his 0 counted. A sportsbook voids it. Being
  missing from the box isn't enough: a receiver who played and wasn't thrown to is missing from it too, and "or fewer" is right. ESPN's own
  list for the game says who sat (types.ts gameList, `sat`), so the final has to keep that list's sat ids beside its lines, and
  answers.js's `value` goes off for one of them (ESPN's core first: the event's competitor roster has didNotPlay and active a person).
- **Letters:** best ball's and categories' watch along at the end, to built; both doors at the end, to partly.

Checks: tsc, eslint (style baseline, two fewer) on touched files; the full unit set 3,730 pass, 2 skip, and one failure beside a running world
(cards.test.js), which passes alone, 18 of 18; scoring-shapes --diff --ref=43e95874 every read the same; check-call-prompts.js twice. No long
checks: nothing scores differently.

## 2026-12-22 · Lane 6 (sports), part 61: a sport's game and season end properly; one row a matchup; a star's own line

Story https://claude.ai/artifact/HS68BNHadSUcd1kk5cXskh. Impeccable: clarify on the star's words, the behind line and the end strip's; shape (a settled brief) on the bell's folded row.
- **A star's line is asked only when no fair pair exists**, one question a stat. "Mahomes gets 246 or more passing yards?", answered "246 or more" or "245 or fewer": the mid-game calls' words, never a half.
- **It's settled at the final alone.** A total only goes up; yards can go back, so being past the number mid-game isn't being right.
- **Out of the playoffs, no roster moves at all**, injured reserve included. The refusal is a result, so someone behind is told to see the latest results first.
- **Behind is read off your clock alone** ("At Q1 9:30, 20 min behind"), never the game's state, so a game already over says nothing different.
- **The crossed eye means hidden, the open one means Show.** Every held one-question page has its Show button.
- **One matchup, one row and one buzz.** Held, how many results are hidden; seen, how many were right and which. A draft's or Squares' own end keeps its row: how it ended is the news. The tap goes to the matchup, where each question says how it came out, so there's no list to unfold in the bell.
- **A game that's over has no field.** Who won and by how much, the points by period, the way into the recap. A last play you watched keeps the field for 9 seconds.
- **A tied half counts neither way**, on the watch along too, and has nothing left to settle.
- **A draft goes on to its game**, never its team's season; two drafts on one matchup are told apart by their kind.
- **The season's last slide is its end slide**, a show's early-ending game included; a one-week game stays the night's one beat, never told twice.
- **Roto is places, then points as they stood.** A roto player has no points of his own, so his face with a 0 says nothing.
- **A sport has weeks, never a finale**, on Home and in the bell.
- **Letters:** none changed; frames p61-*.

Checks: tsc, eslint (style baseline) on touched files; the full unit set 3,685 pass, 2 skip, 0 fail; scoring-shapes --diff --ref=54a3873a every read the same;
check-ask-people.js and check-sport-live.js pass. No long checks: nothing scores differently.

## 2026-12-21 · Lane 6 (sports), part 60: a call settled mid-game says so everywhere

Story https://claude.ai/artifact/89fSfwejXPPnLnHtRVd4nJ. Impeccable: shape started on the bell's folded finals (not built: next), clarify on the settled words.
- **A settled call reads the same mid-game and at the final**: "Right · you said Eagles". A row never changes its words at the final whistle.
- **The rule is the watch along's and the bell's** (call-settle.ts): a part at its end, an Over or an Under the moment the total passes the line. The 2nd half and who wins wait for the final.
- **Only for someone who sees the score.** Held, or behind live on your own clock, it's your pick and nothing more.
- **A part tied has no winner** and counts neither way, live as at the final.
- **Its point still comes at the final**, so the matchup says Right or Wrong mid-game, never "+1 point".
- **Beside several picks, what's settled then the score**: "0 of 1 right · Jets lead by 3", never the score lost to "4 to go".
- **A question's answers are in its own words on its page too**: "More than 41" and "41 or fewer".
- **Letters:** none changed; frames p60-*.

## 2026-12-21 · Lane 6 (sports), part 59: holding off waits for nothing; a skip is seen; hockey has its numbers

Story https://claude.ai/artifact/BS5e1eGHbF3JTUVNAdVccY. Impeccable clarify on the bell's lines and the small words; critique on the part's frames (an independent reviewer and the detector: 25/40, its first four fixes made).
- **Holding off, a game at your own pace is live to you**: the table as it goes, the final by itself, no Show. It's counted as watched as it plays, so turning holding on later never takes back what you saw.
- **Being behind live wins over holding off**, for the whole week of an own-pace game, even one your seat had begun to count: a page that said the score beside a clock 20 minutes back would spoil it. Showing the score ends it.
- **A seat two people share keeps up only when both show scores.**
- **Skip to live asks once.** "You'll see everything that's happened since your clock" is the ask; it counts the game as watched in every game of yours on it. Reaching the end on your own clock asks nothing.
- **A call's bell line names the couch's game it's in**, always, not only when two are alike.
- **An answer is said as the answer, a pick as yours**: "You were wrong: Bills won", but "Wrong: you said 44 or fewer".
- **A total asked as a question is answered in its own whole numbers** ("More than 44", "44 or fewer"); a line you picked yourself keeps Over and Under.
- **A half's call never says the game's final score.**
- **One-game results lead with who won**, in the bell and on the page ("Won by 12.9 over Riley · 24.8 points").
- **A draft's list ranks by average points at that draft's scoring**; a goalie or quarterback in under a third of his team's games comes last, his number still said.
- **A projection is said only when everyone who counts has one**, and as "4.4 proj", never "of 4.4".
- **At a title game's final, who's still to play** is the line, and no place is said until it's decided.
- **Letters:** none changed; frames p59-*.

## 2026-12-21 · Lane 6 (sports), part 58: your week at your moment, whole; who's out, said where the lineup is set

Story https://claude.ai/artifact/Ako4yM8NiQ2XpHpRcn2nSC. Impeccable critique on the part's frames (an independent reviewer and the detector: 27/40, its three first fixes made), clarify on the week's strip and the lineup sheet's words.
- **Behind live, every game of your week stands as it did at your moment**, the one you're watching and the others: over by then, whole; on then, its plays so far; later, still to
  play. Even for someone who shows everything: a number that jumped when another game went final would be two rules in one evening.
- **A lineup says its matchup at your moment**, as live says it, never "10 of yours on it"; until that read is in, or for someone who may not read the week, how many are on it.
- **In a playoff game the watch along's chip is the race** ("Down 1.9"): the season's "1st" over it read as winning. Every other row keeps the place.
- **A phone asks ESPN only when the server is refused at both addresses** (the main session): never on a timeout, a 5xx or a 404; every 15 s for the whole page; the viewer sees nothing
  different.
- **A sport's week: "Under way", "First game Thu 8:20 PM", "Not scheduled yet"**, never "Airs"; not said twice under the page's own week plate.
- **On the lineup sheet a player is a surname and a number**, an initial only where two in the game share a surname (this replaces round e3n's "J. Allen").
- **Who won't play is said in red beside his name** ("Out", "Suspended"); who may not, quietly ("Questionable"). A ruled-out starter has no projection and is in no total; one hurt
  during the game keeps his.
- **The page never says "You're set" while the lineup needs you**, nor "Set" before there's a team.
- **"Their", not "his"**, in the lock's words: the WNBA is a league here too.
- **Letters:** none changed; frames p58-*.

Checks: tsc, eslint (style baseline) on touched files; 1,373 pass, 2 skip on the sports, hub and moves tests; scoring-shapes --diff every read the same. No long checks: nothing
scores differently.

## 2026-12-21 · Lane 6 (sports), part 57: a lineup that needs you is due everywhere, by one rule; a race is this week's

Story https://claude.ai/artifact/7Y4o8joEic4QkNAvBfuehv. Impeccable clarify on the due words, critique on the held page and on the head-to-head door.
- **One rule says a sports lineup is due** (sports/lineup-due.js): Home's hero, the strip, the game's page and the reminder read it, always on the live week, wherever
  your mark is. Never "All set" while the open week needs you. Shows, and a show's own pace, are as they were.
- **The move, then why and its lock**: "Set your Week 5 lineup" over "2 empty slots · locks Mon 10:45 AM". "Fix your Week 5 lineup" when it's full but a starter is on
  a bye, has no game or is out ("Kelce on a bye, Hill out"); past two problems, "4 slots need you". One noun, "slot", in the reminder too (it said "spot").
- **An empty slot is a move only if someone on the bench could still fill it.**
- **Someone held behind can set the open week** (rule 2): one tap opens it, never the locked week, with no note about spoilers (nobody goes home in a sport). Under
  the held week's Show its plate is quiet (one yellow); full, it's one line, "Change your Wk 5 lineup" ("Set ..." read as not set).
- **A head-to-head race is this week's picks alone**, never a gap between season totals, and the door over the same game says the same number as its chip: the game on
  your screen counts "as it stands". With another final hidden, neither says a race.
- **Letters:** none changed; frames p57-*.

Checks: tsc, eslint (style baseline) on touched files; 1,366 pass, 2 skip on the sports, hub and moves tests; scoring-shapes --diff every read the same. No long checks:
nothing scores differently.

## 2026-12-21 · Lane 6 (sports), part 56: a lineup's reminder only when it needs you; surnames from the roster

Story https://claude.ai/artifact/RtNgvuLF53wLtA1a21xWvp. Impeccable clarify on the reminder's words (and again on its first real bell row: "a spot empty, a spot empty"
and "first locks" with one lock were wrong).
- **A sports lineup is reminded only when it needs you**: no lineup at all, an empty starter's slot, a starter on a bye or with no game, a starter ruled out (the bots'
  rule: O, IR, PUP, a suspension, the IL; questionable plays). A full lineup carried in from last week is set. Never a weekly buzz.
- **Once a problem, about an hour before its lock, never after**: a ruled-out starter's lock is his own game; anything else, the lineup's next lock (the first game
  still to start among your own players).
- **The fact and its lock first, where under it**: "Kelce is on a bye · locks 1:00 PM" over "Couch Cup lineup · Week 14"; several, "3 lineup spots need you · first
  locks 1:00 PM" ("locks" when they share one), empty slots of one label counted ("2 RB spots empty"). Surname alone in a push (the main session's spec).
- **No score, no result**: a holder on a delay gets it the same.
- **A person's pick says surname and number, from the roster's last name** ("Sturdivant #17", never "Michael Sturdivant"; a single pick's number too).
- **Letters:** none changed; frames p56-*.

Checks: tsc, eslint (style baseline) on touched files; the sports unit set 1,186 pass, 2 skip (0 fail); scoring-shapes --diff every read the same. No long checks:
nothing scores differently.

## 2026-12-21 · Lane 6 (sports), part 55: one yellow on the held page; a call says what it's worth; a lineup's reveal by surname

Story https://claude.ai/artifact/85hzZkdtvatk3tFbfea9nL. Impeccable critique on the held h2h page (two yellows; a bare "+1"; a plate with another week's time) and on
S3's reveal slide (first names), clarify on the call's words.
- **Under the held week's Show, a due call goes quiet**: the Show is the page's yellow; the call keeps its plate and place, its tag the quiet grey, and names its own
  week where the plate above is another's ("Wk 13 · Who wins?").
- **A call's points say what they're for**: "+1 for each one right" (a week of games), "+3 if right" (one call), never a bare "+1".
- **A matchup's plate says only its own week's time**: never the next week's open picks' "First game".
- **A sport's starters on the reveal are surnames**, never cut, the number under each where the roster has one; a show's castaways keep first names.
- **A lineup's reminder only when it needs you** (the main session, for next part): an empty slot, a bye, a player ruled out, or never set; once, an hour before
  the first affected lock.
- **Letters:** none changed; frames p55-*.

Checks: tsc, eslint (style baseline) on touched files; the sports unit set 1,174 pass, 2 skip (0 fail); scoring-shapes --diff every read the same. No long checks:
nothing scores differently.

## 2026-12-21 · Lane 6 (sports), part 54: whose pick is whose, what each game did to the race; the week's end agrees with its reveal

Story https://claude.ai/artifact/Gamzrm3qSCJHnHMEa1XLK2. Impeccable shape on the door (existing Avatar and TeamMark; assumptions marked, no one to confirm in the loop), critique on its
frames (yours on the left corner collided with Sam's between the two marks: one corner for both) and on the reveal's slides at the week's end.
- **Both picks are faces** on the team's top-right corner, yours just left of your opponent's on a shared pick; a face fades once its pick lost; the logos stay full.
- **A settled game says its swing in the race**: "You +1", "Sam +1", "Both +1", "Neither", never "Right"/"Wrong" in head to head.
- **No record before a week is decided; say when it starts**: the first week's last game's day ("Your record starts when Week 12 ends, Thu"), or, its games over but held,
  "Your record starts with Week 12's results".
- **A game is read in its own week**: the door's week and the watch along's opponent are the watched game's week at your mark, never the next matchup's.
- **The reveal's night slide with one game says its outcome by name** ("2nd in the Pick'em"), never "No wins for you in 1" beside a season slide's win.
- **A week's picks on the reveal say how many came true** ("6 of 7 right", "6/7" in the box).
- **Letters:** none changed; frames p54-*.

Checks: tsc, eslint (style baseline) on touched files; the sports unit set 1,171 pass, 2 skip (0 fail); scoring-shapes --diff every read the same. No long checks: nothing
scores differently.

## 2026-12-21 · Lane 6 (sports), part 53: a chip keeps the team; a surname is the roster's last name; tabs past their room say how many more

Story https://claude.ai/artifact/DiMomDLczj9RF7xErQfCcX. Impeccable shape on the tab strip's overflow (a count over the fade, not a peek: chips are as wide as their
words, so a uniform half chip can't be set; the main session allowed either), critique on the chip and tab frames.
- **A pick chip's line 2 drops the position before the team** (the main session): in a watch along you track which side helps you,
  and two teams can share a colour; the position is a tap away. Hockey's one letter keeps both where they fit.
- **A player's surname is the provider's last name** with what follows it, the old rule only where it gives none: one name for a
  player everywhere, healed at each season's next roster read, never by a hand-run write.
- **Tabs past their room say "+N" over the fade**, a tap scrolling them in; a tab half in view reads as one and isn't counted.
- **Letters:** none changed; frames p53-*.

Checks: tsc, eslint (style baseline) on touched files; the sports unit set 1,142 pass, 1 skip (0 fail); scoring-shapes --diff every read
the same. No long checks: nothing scores differently.

## 2026-12-21 · Lane 6 (sports), part 52: a head-to-head pick'em counts picks right everywhere; a chip never cuts a surname

Story https://claude.ai/artifact/LSmHiHfLCBLZntSiZ8eX3e. Impeccable critique on the frames (one context, words and hierarchy on existing components; the detector
clean on game-week, reveal-slides and start-game): the reveal's big words lost their dot; the row's fact took "right"; shape on the chip (line 1 the surname, line 2 the number).
- **Head to head on picks each worth a point says picks right, never points**: "You beat Sam 6 right to 4", "1–0 · 6 right", "more picks right
  that week wins it". One engine flag (MatchupLogic.byRight) every view reads.
- **Its week is told at its end** as a lineup's is: "Week 12 · You beat Sam" over the count and your place; held, the result waits.
- **The first week decided says a place, not a move**: nobody had a place before it (part 51's rule), so never "Down to 2nd".
- **Between weeks the glance reads the next week's games**: "2nd · Jordan next", never "under way" from last week's finals.
- **A game with no lineup draws no lineup slots**; **a sports row keeps its place beside a due move**, as a show's does.
- **A player's chip** (the main session, from the user): the surname alone on line 1, never cut, a named size down from 9 letters;
  the number leads line 2; the team goes first when line 2 runs out of room; the chips scroll rather than cut a name.
- **Letters:** none changed; frames p52-*.

Checks: tsc, eslint (style baseline) on touched src files; the sports unit set 1,140 pass, 1 skip (0 fail); scoring-shapes --diff every read
the same. No long checks: nothing scores differently.

## 2026-12-21 · Lane 6 (sports), part 51: a head-to-head pick'em says the matchup; a seat joining by code plays

Story https://claude.ai/artifact/T3CrDU2Tjg6Tqe4gt2ejwJ. Impeccable shape on the door (no new component: WeekHere takes this week's opponent; their face on the team they picked
keeps the list's height), clarify on the rows' and the chip's words.
- **A seat joining by code is in the head-to-head schedule from the join's own write**: join-league.ts keeps it as every other write
  does. A game whose answers live outside its state was never written again, so everyone but its maker sat out every week.
- **A head-to-head pick'em is you against this week's opponent, never a race across everyone's picks**: "Down 2 to Sam" once a pick
  settles, the chip "Down 2"; before the week your picks stay the move ("All 7 picked · against Sam"); held, only how many wait.
- **The door shows the week pick by pick against the opponent**: the race over the finals you've seen and the count it's read from
  ("0 right to 2"), their face on the team they picked; a held final counts for neither.
- **No place before any week is decided**, for points head to head too: the chip is the race, or "–" with whom you play.
- **Letters:** none changed (head-to-head is the shows' module); frames p51-*.

Checks: tsc, eslint (style baseline) on touched src files; the sports unit set with glance, couch-standings, watch-along, tonight, guide
and answer-matchups 1,138 pass, 1 skip (0 fail; new cases in answer-matchups, sports-game-glance); scoring-shapes --diff every read the
same. Long checks (9e92e217 changes who a head-to-head schedule keeps), at 7a67f0a0 against 16b12bc2: golden.js 118 games and 14,140 reads every one the same (Below Deck 11 and 12 couldn't start a game in this lane's database, as before); blind.js run --bots The Challenge 41, 125 games, 124 played through (its one problem BACKLOG 571's trivia bot; the run stops at The Challenge 40, not loaded here); season-forward's rehearsal on prod-2026-12-20, every invariant holds, no read differs. The 12-20 backup has no answers head-to-head game (one head-to-head game, a lineup's, no seat missing): 9e92e217 rides with release 2.

## 2026-12-21 · Lane 6 (sports), part 50: a season won by weeks says weeks, everywhere; weeks as one rule

Story https://claude.ai/artifact/XfLjbTd7NQ1WsgavNrctWu. Impeccable shape on the watch along's chip, row and door (no new component: the door's table and its line; decided in the loop,
no questions), critique on the frames, clarify on the bell's and the reveal's words.
- **A game won by weeks won says weeks, never a points race**: the season in its weeks ("2nd · 1 week won · 2 behind Ann"), the shows'
  module's words with the sport's word for an episode.
- **While a week is counted, the watch along is this week's race**: the chip your place this week, the row the gap ("Up 1.9 on Ann
  this week", "Level with Ann this week"), the door this week's points so far ranked with the season in weeks under it. Behind live and
  held, as every team game: nothing of the week.
- **The week's bell and reveal lead with who won the week** ("Ann won the week"; a tie "You and Ann tied for the week"), your score
  against the top, then the season in weeks.
- **A season's graph plots weeks or episodes won** where they decide the winner, sports and shows alike (the main session's one rule).
- **A held week never moves a glance**: checked, both the page and the rows read the season's mark; the hold window ages it for both.
- **Letters:** none changed (weeks-won is the shows' module); frames p50-*.

Checks: tsc, eslint (style baseline) on touched src files; the sports unit set with glance, couch-standings, watch-along, tonight and guide
1,130 pass, 1 skip (0 fail; new cases in sports-race, sports-game-glance, sports-game-push, modules); scoring-shapes --diff every read the
same. No long checks: nothing scores differently.

## 2026-12-21 · Lane 6 (sports), part 49: the Betting pool says your bank; an athlete in a result by surname and number

Story https://claude.ai/artifact/7s3912jRTyN2859u1XG8FW. Impeccable shape on the bank's watch along (chip, row, door; no new component: the Calls list's line,
a stake on its right), critique on the frames (the finished row's words keep whole, the place gives way), clarify on the bell and the rows' words.
- **A Betting pool says your bank, never a Prop sheet's tally or one bet as the game's pick.** Before anything settles at your moment, what's riding
  ("250 riding on 3 bets"); once one has, the bank ("Bank 550 · 2 bets open"); all settled, up or down ("Bank 550 · up 50").
- **Each bet settles at your moment**: an Over once the total passes its line, everything else at your clock's final, the engine's verdict first.
- **Everyone's bank shows only once one has moved**: before, it's everyone at the start.
- **The bell at a bank's final**: who won it, then your bank and place; held, "Your bank is hidden".
- **Bets aren't picks**: a Betting pool stays out of "Your picks this season".
- **An athlete in a result is surname and number** ("Mahomes #15"), one source (athleteWords); a suffix stays with the surname ("Cook III #4"),
  as matchup-game.ts surname already rules. Dropping suffixes would be its own decision.
- **Letters:** none changed (the bank is the shows' module too); frames p49-*.

Checks: tsc, eslint (style baseline) on touched src files; the sports unit set with glance, couch-standings, watch-along, tonight and guide
1,126 pass, 1 skip (0 fail; new tests/sports-bank-view.test.js); scoring-shapes --diff every read the same. No long checks: nothing scores differently.

## 2026-12-21 · Lane 6 (sports), part 48: wrong states on a Season league's championship; what a held seat's door says

Story https://claude.ai/artifact/4n6nXAKSyWrHhKc31E3U7J. Impeccable critique on Ann's page (single context: a two-control fix to an existing page), clarify on
On TV's words, shape on the held door (no new component: MatchHere's own rows).
- **A finished week never says "next" and never offers its lineup.** Here the cause was the test world (a played week's games
  starting after the clock), fixed in sports-cats-world.js; the product read its data right.
- **One Show a page.** A held week's reveal is the page's one Show while the week waits behind your mark; the card's own outlined Show
  appears only where there's no reveal (this-week.ts weekShowOf).
- **On TV never says "Nothing of yours" while a sport of yours is on this week.** Sports stay off the row (they're on the scores strip
  under it); its words say "No shows of yours on this week".
- **A held seat may be told its matchup and season through its mark**: place and record, "Out of the playoffs · Ann and Bo play for
  the title", the round and the two sides by record. Never the week's points so far: "Points show when your clock reaches the final".
- **Letters:** none changed; frames p48/*.

Checks: tsc, eslint (style baseline) on touched src files; the sports unit set with glance, couch-standings, watch-along and tonight
1,106 pass, 1 skip (0 fail; new cases in game-week, sports-game-glance); guide.test.js 12 pass. No long checks: nothing scores
differently (no engine, rulebook or results read touched).

## 2026-12-21 · Lane 6 (sports), part 47: best ball's last week; a head to head season's championship said as a matchup

Story https://claude.ai/artifact/HicX7hbPuHHD73UfeLAXNP. Impeccable critique on best ball's frames; shape for head to head by points' glances (no new component: the
head-to-head module's words, the door's card in its own row style), then critique on the frames and clarify on the bell's words.
- **A week still being played shows each player's points so far** (the whole line's), never "–" beside a touchdown.
- **A player's line leads with yards and touchdowns** ("151 pass yds · 2 pass TD · 36 rush yds"), live and behind alike; a target
  in words ("3 targets").
- **A head to head season says its matchup, never a points race.** While a week is played the chip keeps your place and the words
  say the round and the score ("The championship · up 1.9 on Ann"; a regular week "Up 1.9 on Ann"); between weeks "The championship ·
  Ann next"; "Out of the playoffs". The door's card: the matchup's two sides, then the season by record (W–L), never season points.
- **A tie the table broke by rule isn't a tie** (head to head's seeds, categories won): "2nd", never "Tied 2nd".
- **The bell:** the week that seeds the playoffs says what's next ("you play Ann for the title", "out of the playoffs"); a week
  against the middle "You beat / lost to / tied the middle"; the season ended by its championship, to the two in it, "You won the
  championship · beat Bo 151.8 to 142.9" / "Ann won the championship · beat you 151.8 to 142.9".
- **Letters:** none changed (both modules are the shows'); the sports frames recorded (p47-*).

Checks: tsc, eslint (style baseline) on touched src files; the sports unit set with glance, couch-standings, watch-along and tonight
1,104 pass, 1 skip (0 fail; new cases in sports-hook, sports-box-words, sports-game-glance, sports-game-push); scoring-shapes --diff
--ref=2f9e24f0 and --ref=a00f5007 every read the same. No long checks: nothing scores differently.

## 2026-12-21 · Lane 6 (sports), part 46: a season's end, said right everywhere

The end of a sports season on the grid's views (story https://claude.ai/artifact/MsAsuZu6g4G6HuZUwtxMAi). Impeccable critique on the reveal at the end (the categories and best
ball slides) and clarify on the held row's words; no new component.
- **A season's end you hold says it's held.** Over as the read has it while a begun game of it is held on your phone: the row says
  the held count alone ("6 results hidden", the shield's words, beside Show all), never who won nor your place. "Season over ·" before
  it wrapped at 390, and the page one tap down says it.
- **A categories game's tally is its record** ("You won · 28 categories won, 25 lost, 1 tied"); roto's its roto points; never points.
- **The reveal of the episode that ends a game says how it ended.** Head to head under the week's result ("Took 6 of 9 · Bo won the
  season · you finished 3rd"), a table game as its headline ("You won the season" over the gap); the champion first with playoffs.
  Never "Still 1st" as if more were to come.
- **A sport's reveal cover says "Results from"**: "Last time on" is a TV show's idiom (sports aren't shows).
- **A season's graph plots what decides its winner** (the main session's call, the user's rule): ranked by categories, running
  categories won (a tie a half); by record, wins (with the Wins | Points switch); roto, roto points; else points.
- **Letters:** categories' page end B, reveal final and end B (frames p46-*). Best ball's reveal at the end recorded for the sports
  side; its letters stay the shows'.

Checks: tsc, eslint (style baseline) on touched src files; the sports unit set 1,074 pass, 1 skip (0 fail; 4 new cases);
scoring-shapes --diff --ref=320b67ab every read the same. No long checks: nothing scores differently.

## 2026-12-21 · Lane 6 (sports), part 45: roto at your moment, a categories season's final week

The grid's thin categories views (story https://claude.ai/artifact/7P9KPbjrj8FNZiYKCMqUYX). Impeccable shape on the final week's line (one
line under the week so far, the door's own pattern "Final week: <b>…</b>", no new component); clarify on its words.
- **Roto reads at your moment behind live**, as head to head does (part 43): the chip and door move as plays reach you. A seat whose
  mark is further back is held at its mark, never read at a week ahead.
- **The final state says what must happen for you to win** (head to head by categories, no playoffs): the fewest of this week's
  categories that finish you 1st whatever anyone else does ("Take 3 of 9 and you win the season"; "all 9" when it's every one); when
  no count of yours settles it but 1st is still possible, who must slip ("You can still win it if Cy slips"); "You've won the
  season, whatever happens"; "1st is out of reach". A record's worth its wins and half its ties; the guarantee assumes your opponent
  takes every category you don't. Said in the door only; the chip keeps the place, the row the week so far.
- **The last week is the game's end** (its span's, else the season's known last), never the latest week listed.
- **Letters:** categories' door at the final B (frames p45-cats-final-after). Roto's behind-live frames recorded under mid (already B).

Checks: tsc, eslint (style baseline) on touched src files; the sports unit set 1,070 pass, 1 skip (0 fail; one new case);
scoring-shapes --diff --ref=58d84b4c every read the same. No long checks: nothing scores differently.

## 2026-12-21 · Lane 6 (sports), part 44: the week's Pick'em on the watch along, the bell before the locks, Pick a few's door

The grid's thin views on the big 4, most-played first (story https://claude.ai/artifact/SUaXphe8NiTq7npXrMgb82). Impeccable clarify on the words
(the row's kicker, the push's title, the card's head); the layout unchanged.
- **A week's Pick'em row on a watch along keeps the glances' rules.** A shared place is said once, by the chip; the row names who
  ("Tied 1st" over "With Sam"). While another of the week's finals is hidden from you there's no place or gap (either would move when
  it's shown): the chip "–" over "2 results hidden". The game you're watching isn't counted hidden (you're at your moment in it), and
  the door's week says "Watching" on it, so the row and the door count the same. A live game of the week held for you isn't counted:
  it has no result yet.
- **The week's end says who won** beside your place ("2nd" over "Jordan won"; "You won the week"; "Alex and Jordan tied for 1st"),
  recapStanding's words, never a gap as if it's still on. A team pick at its final says how it ended ("Won by 7").
- **The push for picks left says "locks"** as the Games row does ("3 picks left · locks 1:00 PM"); the day only when it isn't today.
- **Watch from kickoff on a game that's on with no plays in yet starts at the game's own start**, never "hasn't been played yet".
- **Pick a few's card says a shared place** ("Tied 1st of 3"); a final's recap card names a game by its kind on its own matchup.
- **Letters:** slate's watch along chip + row mid and final B, its bell before B (frames p44). Pick a few's frames recorded under
  fresh-picks, whose letters stay the shows'.

Checks: tsc, eslint (style baseline) on touched src files; the sports unit set 1,069 pass, 1 skip (0 fail; 5 new cases, one
push expectation moved on purpose: "1 pick left · locks Sun 1:00 PM"). No long checks: nothing scores differently.

## 2026-12-21 · Tonight A 2.0, part 4: one name a person, and the words

docs/PLAN-tonight-a2.md, "Part 4, as built". Impeccable clarify, phone first at 390.
- **One name a person, and how a screen picks it.** Two columns, two rules, never mixed:
  - `season_cast.goes_by` (0489) is a show's: what the show calls someone where it isn't their first name ("Kilby" for Danny Kilby, "Thien
    An"). A person sets it, or the cast research does. Null, the default, is the nickname in quotes in their own name ("Chris “CT”
    Tamburello" is CT; never an apostrophe's: O'Brien), else the first name.
  - Our bot looks it up by itself, for every season of any show someone follows or plays (goes-by.ts, 0494; the user, 2026-12-22: "we just
    need to make sure this isn't a code fix we need to do every season on every show"): once the cast is in, and once more after the second
    episode's results, when the recaps show what the show says. A name counts only with a sentence that says it; it fills blanks, and a name
    a person set, or took off, stands for good. Nothing waits for a review: the season's History says what it found.
  - Two people in a cast who'd read the same are told apart by their first names: neither is filled in.
  - Every question that lists a season's people says it ("Danny Kilby (the show says Kilby)"), and an answer in it lands on them
    (cast-listed.js; findCastawayByName).
  - `season_cast.last_name` (0488, on redesign-sports) is an athlete's: the roster's surname, written at every roster read, never by hand.
  - A screen asks one place. `castName(face, game)` (moves.ts) where a game's cast is at hand: a defense by its nickname; else `goesBy`;
    else a face with a sport's position by surname (`last` where the roster gives it); else the first name, with an initial only when two
    would read the same. `calledOf(person)` or `called(name)` (cast-name.js) anywhere else on a show. A new screen never takes a name's
    first word itself.
  - A crew's job isn't a position: a show's cast is never read by surname because it has one.
  - A name in a small space is never cut ("Johnn…"): it steps down a size or two, then takes two lines ("Johnny Bananas" under a small
    face), measured (`FitName`, ui/fit-line.tsx). scripts/dev-test/check-names-fit.js walks a season of long names at 390.
  - Over a picture (an Episodes plate, someone's card, their page's head, two side by side) it wraps at its spaces at the size the others
    beside it have, and only a word too long for its place steps down (`FitLine two="first"`): one size a row reads as one row. A column
    of names in a table goes to 10 px for one long word; the vote chart's columns widen for it (`roomFor`).
  - In a row of faces a button is held to the top (`self-start`): a button centres what's in it, so a name on two lines would lift its
    face out of the row.
  - Castaways' Stats and the Episodes tab call people as Tonight does (`lab.short`, a stat's `first`: the season's stats, whole where two
    would read the same). A fix's question lists them as every question does, and a name typed in Add, a fix or the stats' search finds
    whoever goes by it.
- **After a merge, one group, whoever's asking.** The rulebook's phase says when, whatever research recorded. Named by the recorded moves,
  else by the phase ("Merged").
- **The due strip says what to do, then which game and by when:** "Replace Kilby · 1 more move" over "Couch Cup · choose by Tue 8 PM". The
  game led before ("Couch Cup: replace Danny"), and the cold read didn't know what a Pool Party was. "Waivers" and "claims" stay on the
  Waivers page, where the rule is explained (the user finds waivers confusing). A sport keeps them: its players know the words.
- **One fact, one phrase:** where you are is "Watched Ep 8" on every tab. A season nobody has given a length is never "finished".
- **A whole hour is "8 PM"** on a show. A sport's pages keep "1:00 PM", beside a slate's 4:25s.
- **The tab bar's counts aren't red on a show.** Red is for leaving, yellow is the one move (the strip's), so a count is quiet, and the tab
  you're on has none. A sport's stay as they were, for its own round.

Checks: tsc, eslint (style baseline) on touched src files, the unit set. No long checks: no scoring, rulebook or engine-scored results read
changed.

## 2026-12-21 · Tonight A 2.0, part 5: motion, states, and the check

docs/PLAN-tonight-a2.md, "Part 5, as built"; docs/design-round/tonight-a2/build-check.md. Impeccable harden, critique and one batch, phone
first at 390.
- **The news plays only where it can be seen.** Under the Tune in bumper or the reveal it waits, and it plays as they go. A first look on a
  phone counts as news.
- **On the night the way in leads.** From an hour before airtime, and for someone behind, Start watching (Watch live, Catch up) sits
  straight under the couch, and Before you watch follows it with the yellow. It was the other way round, and "On now" had no way to start
  in the first view. Nothing's lost by going early: the start screen shows any move not set, with Set it.
- **Grey is gone, everywhere on a show's page.** A locked starter keeps their colour, with the padlock and "Locked". Someone two behind had
  read three locked starters as voted out. A sport's locked faces stay grey.
- **A short name is never guessed.** The season's Goes by, else the first name. Tonight alone used to take a surname from the write-ups.
- **Today is said as today** on every lock on a show: "by 8 PM tonight", never "by Wed 8 PM" under "Ep 4 tonight".
- **A headline is sentence case, and isn't shown when it only says who left** (the caps line above it just did).
- **A mark most of a group wears is said once** in the group's heading. Immunity leads over Reward on a face.
- **The finale's box says who won.** The portrait stays the final order's.
- **"Plan it with the couch"** in place of "Watch it together" on a show's Tonight, which read as a second Watch along.
- **How a game was won is one rule** (glanceHow, endHowOf) on the card, the opened card and the finals line. By a margin, the card says whom by.

Checks: tsc, eslint (style baseline), the unit set, check-tonight-look, check-tonight-homes, check-own-pace, check-whats-on,
check-moves-run, check-tune-in, check-desk-readonly. No long checks: no scoring, rulebook or engine-scored results read changed.

## 2026-12-21 · The Episodes tab, part 1: one episode at a time

docs/PLAN-episodes-tab.md, "Part 1, as built". The design is docs/design-round/episodes-round2.md's; Impeccable harden, once, on the states it
hadn't drawn, phone first at 390.
- **What leaving cost sits beside the red word, on the picture.** It was said twice (the tag, then a row). The tag says the whole way out.
- **The strip is one component in two sizes.** Slim on Episodes: its one job is which episode. Where the couch is stays Tonight's.
- **An unseen episode has a page, and it says nothing of the episode:** its number, its day, and the one thing to do.
- **No moves strip on Episodes.** Nothing there is due; Tonight's tab carries the count.
- **A number on a card is what the game counted,** and its lines always come to it: a captain's ×2 is a line, so is reaching the final.

Checks: tsc, eslint (style baseline), the unit set, check-episodes-tab, check-desk-readonly. No long checks: nothing scored changed.

## 2026-12-22 · The Episodes tab, part 2: the fix

docs/PLAN-episodes-tab.md, "Part 2, as built". Impeccable harden, once, on what the round hadn't drawn (the bot away, by hand, another couch,
no change, no signal, a second opinion answered), phone first at 390.
- **"Not checked yet" is its own word.** Being checked while nobody was looking would have been a lie; it comes with Ask ChatGPT.
- **One yellow a sheet: Send it to be checked.** By hand is a quiet line under it, since a check is worth having even for whoever runs it.
- **Where one couch's hand stops, the button says so:** "Fix it in your games now", then "Everyone else's once another couch, or our bot, agrees".
- **What it would do comes from the real tables, rolled back,** so what's said before sending is what happens (the check compares them).
- **Waivers in what you can do** (the user, 2026-12-21: "I'm not confident if or when a waiver period is open"): "You can still swap a player in
  4 games · Until 6:29 PM tonight", and the button says Swap. It said "Add/drop windows open · 4 games".
- **A team's place is among teams** ("your team was 2nd"), and money keeps its sign ("$8 · Riley won with $56").

Checks: tsc, eslint (style baseline), the unit set, check-result-fixes, check-episodes-fix, check-episodes-tab. No long checks: the sync and the
settling are untouched.

## 2026-12-22 · The Episodes tab, part 3: told

docs/PLAN-episodes-tab.md, "Part 3, as built". Impeccable harden, phone first at 390.
- **A fix is one row in the bell, and it always says how things stand now.** Fixed, then undone, isn't two rows that disagree.
- **"You were right" is only for whoever said so.** Anyone else it moved hears "Ep 8 was fixed" and by how much.
- **Tonight's line is quiet and goes once you've looked.** A total that moved with nothing said reads as a mistake. Never yellow: nothing's asked.
- **A correction's icon is the Fix button's pencil,** not a trophy: it may have cost you points.
- **A place is the game's own ranking,** never worked out from points alone.
- **A notice opens the thing it's about:** the episode, and for a second opinion the question itself.

Checks: tsc, eslint (style baseline), the unit set, check-result-fixes, check-episodes-fix --only=told. No long checks: nothing scored changed.

## 2026-12-22 · The Episodes tab, part 4: motion, and an episode still to air

docs/PLAN-episodes-tab.md, "Part 4, as built". The motion-design skill's figures as the round settled them; Impeccable harden on the new page, phone
first at 390 (667, a watcher, someone behind, The Traitors, Below Deck, before the premiere).
- **The number moves, then the word says so.** Never Fixed over a number that's still wrong.
- **What you're watching stays where it is:** the card keeps its height and its place while a fix lands.
- **A sheet closes onto what it did.** The change plays on the page, not behind the sheet.
- **An episode's arrival is once a phone,** and only your last one: a page you go back to is still.
- **An unseen episode's page is about its people:** who's still in, as far as you've seen. A face missing would be a spoiler, so the check counts them.
- **No tribe's edge on a face on this tab,** here too: the heading says the tribe.

Checks: tsc, eslint (style baseline), the unit set, check-episodes-tab (two worlds), check-episodes-fix, check-desk-readonly. No long checks: nothing
scored changed.

## 2026-12-22 · The Episodes tab, parts 5 and 6: proved, and the one check

docs/PLAN-episodes-tab.md, "Part 5" and "Part 6, as built"; docs/design-round/episodes-tab-check.md. Impeccable critique once, then one batch.
- **Nothing on a page is worked out that the results don't say.** "1st Immunity" and "2nd Immunity" were a guess, and two seasons' copies disagreed.
- **Only winning the part is the part's result.** Something else won in it (a power, a shield) is on their card.
- **A number on a card is its lines' sum, all of it on the card.** What leaving cost is a line: "For leaving −3".
- **A short word that's cut off is worse than a long one:** where a mark doesn't read alone, the whole words show.
- **Two people who have seen the same episode see the same page.** Nothing on it is judged by how far you've watched.
- **What one save changed is said once:** how many, by whom, when, and what it came to.
- **A sheet's parts hold their size from the first frame.** Nothing moves under a thumb when a number arrives.
- **A button on an offer says what a tap does** ("Take it off", "Cristian too"), never "Add" on something that takes away.
- **Your place "moves up to" or "drops to"** (the main session): one number, and which way.
- **An unseen episode has no title** (the main session, confirmed).

Checks: tsc, eslint (style baseline), the unit set, fix-proof (twice), check-result-fixes, check-episodes-fix, check-episodes-tab, check-desk-readonly, the old checks as
the plan lists them. The long checks run on the merge.

## 2026-12-22 · Every stat, built: the doors, motion and the check

docs/PLAN-every-stat.md, parts 3 to 5. The user, on the story: "Yes build stats as shown"; on every door: "the tap in should be contextual."
Impeccable shape, animate, clarify and critique; phone first at 390.
- **A number is the same on both sides of a door.** Tonight's boards and the hub's By the numbers are worked out of Castaways' own book, so names got
  shorter there too ("Won Reward") and votes count votes.
- **Someone on a board opens the stat on them,** not their sheet. A face anywhere else on Tonight still opens the sheet.
- **A door keeps the view you use** (Totals or By episode), except from a sheet's stat board, which leads to the nights.
- **How far a number is in goes with it everywhere** ("through Ep 11").
- **"Never did" counts whoever was still there the first time it happened,** and says how many had already left.
- **Red is went home. Green is how much, or voted right.** Never green for leaving.
- **Only a sort moves.** Everything else about a stat is read.

Checks: tsc, eslint (style baseline), the unit set, check-every-stat (every stage), check-every-stat-pages, check-new-stats, check-desk-readonly,
check-cast-props. No long checks: no scoring, rulebook or engine-scored results read changed.

## 2026-12-22 · Points on the mid-game calls

[calls-points.md](calls-points.md). The user: "everyone given 200 points to bet", then on how much: "I think being restrictive to point is okay
because someone can't yolo. Tho the ability to up your bet is fine. Is 20 default bet, with the option to half or double too narrow?"
- **10, 20 or 40, all night, 20 chosen every time.** All in, a cap of 100, a cap of 50 and a doubled 4th quarter were each played through 18
  recorded games first; the table's in the paper. The leader changes in the 4th on about a third of nights with three, half with twelve.
- **What it wins is the number in the ink,** how likely it is stays muted beside it.
- **The Calls chip is your bank,** and no place shows while everyone's level.
- **Names are never cut:** everyone's answers are faces, a number leading the faces that put it on.
- **Ada and Max leave the table once a friend has bet,** unless they've answered half the calls.
- **"They got to 36 together, past 33":** a reached number is said as it ended, never the one asked for beside a bar that says another.

## 2026-12-22 · The bet is a chip

[calls-points.md](calls-points.md), "Chips". The user, on the first story: "Thoughts a cute little poker chips?"
- **Three chips of three kinds, a number on each,** over a stack of 10s: read without counting, and still at 24 px beside eleven others.
- **The picked one is bigger and ringed, the others only a touch quieter,** so nobody wonders whether 40 can be tapped (the main session).
- **A win comes back as a pile** and the bank turns over as it lands; a miss goes grey and slips away.
- **"You can still change it"** for the three seconds it's true, in place of "or tap the other".

## 2026-12-22 · Lane 6 (sports), part 65: the bell waits for you; a game over leads with who won; twelve at the table

Story https://claude.ai/artifact/R7SiaTD9AynufNbhxdTE5q. Impeccable's critique, with a cold reader on seven frames of twelve
people: of its five P1s, three are fixed (a champion's record, Squares' digits, "You can't finish 1st") and two were the stand-in's own.
- **The bell says nothing of a final to someone behind on it** (the main session: "a late notice costs nothing, an early one spoils it"), for anyone on their own
  clock, there or gone: "Bills at Chiefs is over" in the 2nd quarter already says there's no overtime.
- **It comes when they've caught up**, new from then, or at 9 AM their time the next morning, saying only that it's there to see: "Bills at Chiefs is over" over
  "Your picks are in", or "6 results are in" where a draft or Squares is among them. One line and one push a matchup, a Betting pool and Pick a few in it too.
- **The morning is the first 9 AM more than four hours after the final**, so a game over at 2 AM is that same morning's.
- **Under Welcome back you're where you left it** until you choose, on every page and in the bell.
- **Going behind live counts as hiding it again**, on every phone (migration 0496). Rewinding a clock that's already behind doesn't: you've seen it.
- **A sport's game over leads with who won it**, large, with you beside them: your place, and what you had. You won: you alone. No record stands under a title, since
  a record stops where the playoffs start. Everyone level, one matchup's score, or a game called off keep their own cards. Shows keep theirs.
- **Squares over leads with whoever won the most**: "Nina won with 2 points · you had 1".
- **At the end the recap is the one way in** to Plays and Stats.
- **"You can't catch 1st: too many of your picks are theirs too"** where enough games are left for it to look possible.
- **Twelve:** past three on a side, the matchup's band counts them and every name stands under it, yours first; an answer in More picks lists every name. A folded
  table is six rows, you always one of them, with dots where people are left out, then All 12. The season's table keeps its own order wherever you are.

- **In More picks a wrong answer of yours fades** and keeps its white rule, as a losing side does (the user, 12-19: "if someone wins, their team is faded").

Checks: tsc, eslint (style baseline); the full unit set 3,929 pass, 0 fail, 2 skip (the last changes after it: check-bell-waits' and check-picks-behind's own runs, tsc);
check-hidden-again, check-kept-pages (a sports world, its behind-live part, and a show's four tabs), check-picks-behind, check-bell-waits, check-players-sheet on three
real games, check-call-prompts (one line failed at this machine's full load on a 3 s wait; it waits longer now and that part passes). No long checks: nothing scores differently.

## 2026-12-22 · Lane 6 (sports): the live test of two games, an NBA and an NHL one

Story https://claude.ai/artifact/7cP1tzxEKYFGS5PaJpjByX. Decided as it ran:
- **A held page says the same from the start on, over or not.** "Under way" and "Hidden: show the score to count the points." stay after the final, and Start a game on this one isn't
  offered on a held game once it's begun: a page that changes at the end says it's over, as the bell isn't allowed to (part 65).
- **Going behind live hides what this phone had been shown of that game**, on the cards too, not only in its games.
- **Four games or more on one matchup are a count and one fact:** "5 games · on your square"; over, the ones you won lead ("5 games · you won 2 · 1 of 2 right").
- **Who didn't play says so under the 0** ("Didn't play"); football says "No stats", since its box score leaves out whoever did nothing it counts.
- **Everyone in a one-game game is its two teams'**, never the league's.
- **Over and not counted yet is "Settling"**, never "Tied 1st" at nothing each; counted and still nothing is "Nobody scored".
- **A week's picks made part-way leave out the games already begun** (the main session): in the count, the finals and the race.

Checks: tsc, eslint (style baseline); the full unit set once with the worlds down, 3,933 pass, 0 fail, 2 skip; after it, the sports, game and kept-shape tests, 1,022 pass. No long checks: no
scoring changed. Impeccable: critique this afternoon (part 65); tonight's words follow its findings and weren't run through it again.

## 2026-12-22 · Catching up on a show you only watch

The user, catching up on Below Deck two episodes at a time: "it'd make more sense to tap thru instead of tapping the button to get to the next
episode", "the recap should show the episode number it's for", "I've seen ep 8 too … an easy misclick waiting to happen", "some weird timeline
tiles", and of Tonight's headline: "I'm watching at my own pace. I know that episode 8 is out." Impeccable shape and clarify, one check, one batch;
phone first at 390 and 412, 844 and 667 high. `scripts/dev-test/story-catch-up.js` (the frames), `check-step-through.js` (a case for each).
- **Several recaps are one story.** The tap past an episode's last slide opens the next one's title card; a tap at the left goes back, across them
  too. Skip all leaves the lot; the next one's name beside the marks skips the rest of this one.
- **Every slide says its episode**, and which of how many: the show, then "Episode 7 · 3 of 3", at the top of recap and reveal, watcher and player.
- **A last slide never asks about one you haven't said you've seen.** A watcher's ends on Back. A player's keeps the next one's Reveal, quiet beside
  Share, with Back the big one. The next is said on the page, on purpose.
- **A player's run goes on by a tap too**, and stops only for a move that revealing the next would lock (`strip.tsx locksUnset`): that move is
  then the big button, by its own words. A later night's keeps for the run's end, where it can't give away who's still in.
- **A tap is only ever the slide's it's on.** The second of a double tap (half a second, a thumb's width) answers nothing, and taps while a slide
  loads skip nothing. Nothing is ever revealed that wasn't asked for: the page loaded again under a reveal used to reveal the next one.
- **A seen episode's box always says something of its night:** who left, the night's biggest moment, the person its write-up is about in the
  write-up's own words, its title on the show's colour. Two people the words could mean: neither. "Nobody left" only on a show people do leave (half
  its episodes or more, by what you've seen), here and on the recap's card.
- **What's left is said as yours: "4 to watch",** never that it's out. "Behind" stays between people. "Up next: Episode 8" was the other way: the
  button under it already says 8, and so does the strip.
- **"Watch Episode 8", "I've seen it", "I've seen up to…"**: what it's for, then the two ways to have done it, as plain as each other. A TV, never a
  play arrow: nothing plays here.
- **A watch along ends when you say you've seen its episode,** its clock running or not, on every phone. One put on again, having seen it already,
  stays: what counts is whether you'd seen it when it began, not the clock (the user's own was still running).

Noticed, left alone: a recap with the couch's GIFs shows them twice on its last slide (the slide, and the strip under it); the bar on the other
tabs still says "I watched Ep 8"; a sport's bar still says "behind" and "are out"; a finished season at your own pace asks "Seen Ep 5?" and has no
Watch button; the faces over the strip can cover each other's "Ep 4".

## 2026-12-22 · Playing alone at gameyourshow.com/play

[PLAN-guests.md](../PLAN-guests.md), "Slice 1 as built". Built to the approved story; what the lab left open went through Impeccable (shape before,
one check on the renders, one batch).
- **The heading says what you do** ("Call what happens next"), where the code will be. The line under it is "Pick an answer, win points" (the main
  session: "200 points, two answers at a time" doesn't tell a grandma what she'll be doing).
- **The game and its yellow Play are one thing to tap.** A game that's still to come is a plain row, never something that looks like a button.
- **No reactions alone.** Their place says when the next question comes, and in a game played back takes you to it.
- **What you've got riding is always in sight:** one row, how far along in it.
- **Your name is used:** in the table and over the podium; "You" only where it's a sentence.
- **A computer is its own animal with a robot at its corner,** and "computer" beside its name in a list.
- **"No points in the 1st quarter",** never "They got to 0 together, 13 short".
- **40 seconds for a question in a game that's over,** and the mouse or the focus on it stops its time.

## 2026-12-23 · An answer that couldn't tell says nothing, in new answers only

The user, about 12:20 AM: "yes, make the couldn't tell change for new episodes only." What it had been put as: an answer that couldn't tell would stop
counting against a moment, for new episodes only, so no score they've already seen would change.
[PLAN-results-settle.md](../PLAN-results-settle.md), "An answer that couldn't tell".
- **Kept with each answer as it comes in, never worked out later.** One from before has nothing kept and counts as it always did, so there's no date in
  the code and nothing settled can move.
- **One answer that says it is still one source,** in the games as one look always was. A couldn't-tell doesn't back it up.
- **Two looks since that couldn't find what only one says keep it out** (the lane's call, on the numbers: a third of those were wrong, one in eight of
  the rest). A second voice brings it in.
- **Who went home, who won, nobody going home and who became a Traitor keep today's bar.**
- **A split the tie-break couldn't settle either is out, as today,** not left on the desk.
- **Nobody's told, and no word changes,** but the desk's reason for a result that's out with nobody saying it didn't happen: "Out of every game: not enough
  answers say it happened".

Checks: tsc, eslint, the unit set, check-couldnt-tell, replay-answers and settle-copy on a copy of 2026-12-22's backup, bot-clock-through,
check-watched-results.

## 2026-12-23 · The front door, and a new person's first evening

[PLAN-front-door.md](../PLAN-front-door.md); [front-door-spec.md](front-door-spec.md). Intent, Perception-First Design and Impeccable once, then one check (a cold read by
four people, and one design check) and one batch.
- **"Make a game of anything on TV",** two lines, in place of the brief's "whatever you're watching": shorter by a line, and the line bought the answers their place in the
  first view at 667 high.
- **The game isn't Sunday's best, it's the best question:** Broncos at Raiders over fourteen others, for a lead that changes with 29 seconds left. Its colours fill the
  screen, so the Broncos wear their orange. "Lit means yours" is broken on purpose there: nobody's in the game yet, and the two colours are the poster.
- **Keep playing takes the answers' own place.** The thumb's there, a phone's own bars can't cover it, and nothing on the page moves. Before that there's no yellow on the screen.
- **A wrong guess is "So close",** with how long it was right for and how many of the computers said it too. Never "Not this time".
- **No percentages, no chips to size.** "wins 27", "wins 15", and in words that you have 200 points and it's never money. /play has the rest.
- **While there's a list, Play now leads the doors.** A yellow Start that ends in a waiting list was the cold read's first complaint.
- **The doors say nothing about rooms or playing together at /play:** there are none yet. For a stream: "However many open it, each plays their own game".
- **Together is said in the two phones, not in a section of its own** (the main session: one more beat after them, the season, and stop).
- **How far you are is asked in words, as a show's picked:** caught up, partway, not started. Nothing's assumed.
- **What you sign in with is made from your name,** and your animal where somebody has it. Said under the name; agreed to first when it changes.
- **The couch is made by sending its link.** Nobody's asked to name one; the pencil's there.
- **One next thing on Home, never a list of steps.** Yellow, since nothing else there is due when it shows.
- **The tour never starts by itself.** Everything it had people act out is now the thing itself.

Noticed, left alone: on the field, "TOUCHDOWN" runs in from the edge and is half off it for a moment; the wordmark and Games touch on today's Home at 390 with no couch's name
under it; Start a game on a couch of one shows half its kinds faded ("With a computer player").

## 2026-12-23 · Settings: one door, and one ⋯ on a thing
- Decided by: Claude (the user's brief, 2026-12-22: "confusing that there are two; the gear and the profile pic"); three cuts wait on the
  user's yes ([settings-one-door.md](settings-one-door.md), "What goes")
- Why: the page was controls where every app people know has a list, behind two doors that led with the same face, and one gear opened four
  pages. Two cold walkers finished 9 and 10 of twelve everyday things before, 12 and 11 after.
- What: your picture opens your page (rows with their values, one page down and never two, Sign out last and red); a show, a league, a game
  and a couch each have one ⋯, headed by their own art, leaving last and red. No gear anywhere. All off until morning is new; a show's off is
  off, its reminders too.
- Rejected: a gear kept beside the picture (two doors); a search bar (the user: not a solution); a tab for you (the bar is Home, Games, chat);
  your picture inside a show or a game (that corner is the thing's own ⋯, and two round things there is what we're removing).
- Supersedes: Round 0's "one gear on every bar", the redesign's piece 5 and step 8.

## 2026-12-23 · Light mode is retired
- Decided by: the user ("default all the time to the dark mode. Maybe even retire light mode")
- Why: nobody designed it, and every screen since Prime Time was drawn at night.
- What: Night in the server's own HTML, whatever the account or the phone says; the choice is gone from both designs.
- Left: Next's own error page still follows a light phone (BACKLOG 685); the light tokens nobody reaches (686).

## 2026-12-23 · Games is a place to find something to play, never a second home
- Decided by: Claude, on the user's words (2026-12-22/23: "almost a second hub", "your opinion on if a games launcher is the correct choice"); the user hasn't seen it yet
- Why: Home keeps what's due; nothing on it answers "what could we play?". The wall is Start a game's own front with the picture first, so the page is one more door to something that's kept either way.
- How: `/games`: your games in one row (one that needs you first, saying what it needs), one kind of game at a time played back on a show you watch, Surprise me, moods, one row for everything else.
- Kept or folded: a game remembers its door (`made.door`). No new game from it in a month and it's folded into Start a game (PLAN-play.md has the query).
- Rejected: a second hub with its own list of what's due; a grid of tiles (it's what Start a game's gallery is, and it asks somebody to know the names).

## 2026-12-23 · Start a game opens on one game already made, and its first move starts it
- Decided by: Claude (the create-a-game verdict, 2026-12-23)
- Why: eleven to eighteen taps and a wrong starting episode before the first pick; a first pick is the only thing a person came to do.
- How: `ready/ready.ts` reads the first move from the game's own spec, never its name. Ten seconds' Undo before anybody hears, and who'll hear is said before the tap.
- Rejected: a wizard with fewer steps (still settings before play); a Start button under a finished setup (the pick and the start would be two things that mean one).

## 2026-12-23 · A game made on a show starts from the maker's own next episode, at your own pace
- Decided by: Claude, waiting on the user's yes in the story
- Why: somebody seven episodes in was offered a game from Episode 12. No existing game's points change: own pace has started everyone at their own next episode since November; only what Start a game proposes is new.
- And: joining such a game from further back than its start keeps your own mark. It used to move you, and the show, on to the game's start and name everyone who'd left in between (`GhostLogic.paceJoin`, couch-joins.ts).

## 2026-12-23 · Replays are made on the server when somebody first looks, and kept for everyone
- Decided by: Claude, by measuring (PLAN-play.md, "Where the replays come from"); the main session agreed
- Rejected: a finished season shipped with the release (tells whoever hasn't watched it how it ended, and isn't their show); the phone (455 KB and 8 to 20 seconds on a slow one); a nightly job (shows nobody opens).
- One that stops partway is kept as that until a new episode or a new engine, so it's never tried on every look.

## 2026-12-23 · What's made up says so over the picture
- Decided by: the cold read (somebody who'd never seen it, read as Grandma and as the data lover)
- Why: she thought she was in a game with strangers and coming second; he took the place for his own. "If you three had played · made up" is over every replay on the wall.
- With it: pretend money is called that; nothing that wants a season is dealt with two episodes to go; a game just made reads as it stands, and asks "Have you started watching?" only once you go to change your pick.

## 2026-12-23 · Your sports games are in Games' row by their matchup, and tonight decides the order
- Decided by: the main session (the merge had left them off: "on a Thursday night somebody with a draft, Squares and a pick'em on Texans at Eagles can't find them"), after the user's "organize by the game" (2026-12-06)
- How: one card a matchup, both marks, when it's played, how many games of yours, how they stand (never that it's on or over where its score is held). On now first, the latest to start leading; then what closes and what starts tonight by the clock, a show's and a sport's alike; then what's just over; tomorrow's; your other games; three further off. A tap opens the matchup.
- A sport's longer game (a week's picks, a season) is a card too; it was there only while it needed you.
- Rejected: a second row for sports (two places to look on the night both are due); a card a game (twelve cards of one evening).

## 2026-12-23 · Start a game offers nothing whose next move has no screen
- Decided by: the main session, from the dead-code list ("Alive and broken")
- How: one list, `start-gallery/no-screen.js`, read by the gallery's check, its changes, the bot's menu and manual; the screens are BACKLOG 750 to 754. Asked for by name, a rotating host or a keeper league says it isn't ready and offers the closest.
- Your own question on a show is a yes or no, or a person, about one of the show's moments, which research settles. On a sport it isn't offered: nothing could settle it.

## 2026-12-23 · The front page plays a season with the app's real card, kept as markup
- Decided by: Claude, on the main session's brief (Survivor 49, nobody real, nothing asked of our server)
- How: Knockouts, since its picture is the plainest (the lowest falls) and names nobody on the show, so it can't tell somebody who hasn't watched. The engine played it on the real results; the card's markup is kept at each step and one is turned into the next in place. 3 KB, against the 40 KB allowed.
- It stops with two left and an episode to go: what's open is the reason to start one.
- Rejected: the app's card bundled into the page (its reads, its session and some hundreds of KB with it); a film of it (heavier, no sharper than the phone, and it can't have your own animal in it).

## 2026-12-23 · A first game is asked of somebody whose couch is made, never of somebody alone
- Decided by: Claude
- Why: a game lives on a couch, and somebody who said "Just me for now" has none; making one behind that answer would be an answer to another question. Home's one next thing already asks them, and says so as it makes it.
- How: `/start/4`, the ready card with only games one person's first move starts, and no computer players in the seats: the first game is theirs and their people's.
## 2026-12-22 · The watch along's talk: one conversation, and people always win

- **The user picked A** (the first sheet, about 8:30 PM, relayed by the main session): "For the reddit decision, I agree A I best. However we need a way to manually add a reddit thread, and
  optionally silence one thread (for sports teamA vs teamB), or turn it off all together." B (Couch and the subreddit as two tabs) is out.
- **No ready-made lines** (the user, 8 PM: "canned responses in the party watch along should stay out. I feel it lessens the authenticity"). The fold is Reddit's alone.
- **Decided in the round, for the user to overrule:** 90 seconds is quiet; Reddit's share of the chat (two lines, 60% when quiet, a third at All while people talk); which comment stands for a stretch
  (live, the newest with something to say; later, the most upvoted; never called best); a switch is by subreddit and lasts; who gets an added thread, with one row the user didn't ask for:
  where there's already a thread from that subreddit, another one is for you and your couch, never everyone.
- **Numbers it rests on:** the Survivor 51 finale's thread ran 392 comments a minute at the reveal; the most a couch has written in one episode is seven lines.
- The plan: [PLAN-watch-along-talk.md](../PLAN-watch-along-talk.md). The story: https://claude.ai/artifact/DNhoUsp5U41Yg548u7SYB9. Built on `watch-along-build` on 2026-12-23, nothing live: waiting on the user's look (what was settled while building: the plan's "As built").

## 2026-12-23 · The watch along goes out, and one thing's open over the talk at a time

- **"release the watch along"** (the user, about 1 PM, relayed by the main session): a yes to the film as it is, https://claude.ai/artifact/3K3TLSeupxETJsrvYrBFxG.
- **The shelf** answers two asks of the same day: the tiles "need to be able to collapse when game tiles open and vise versa", and "how does a user get to the cast view". Doors for your games,
  Tonight and the cast, one open at a time; the talk keeps half of a tall phone with the tallest open.
- **Decided while building, for the user to overrule:** a game's field stays on top with the shelf under it, so the app's calls come out under the doors; nobody's marked on the cast (their 12-02
  words stand); a thing that's folded never opens itself; closed lasts for the night on that phone; games show whole or not at all ("2 more").
- **What a tap made with no signal does** is next (BACKLOG 723 to 725): never lost, and in time if it was tapped in time, for five minutes.

## 2026-12-23 · One Chat for the couch, and a line keeps where it was said

- **"Chat Ill take your rec"** (the user, about 5:50 PM, relayed by the main session), to way C of three: one Chat with every show in it, a night opening the episode with what was said under the moment it was about. The story:
  https://claude.ai/artifact/GsW4rsVq15DZjX7eg3x97T.
- **Yes to three more in the same words:** a message to one friend is seen by the whole couch once they've got to that point (notes already sent stay private); "Casey watched Episode 12 and heard what you said", once a night; "Riley revealed Episode 5" leaves the chat.
- **Why C:** 42 lines typed in three months is too little for a room a show, and people look for a Chat button.
- **Decided while planning, for the user to overrule:** a night you haven't seen says who and nothing else, not even that more has come; a line to everybody asks whether to wait for whoever's behind, only when somebody who shares where they are is; the app's guess at which show a line
  is about locks it and is never shown; "Show them anyway" goes, since a held night opens its episode.
- The build: [PLAN-talk.md](../PLAN-talk.md).

## 2026-12-24 · Two names: Play it again, Who's seen what

- **"Run it back" is "Play it again"** (a finished game started again on the next season or the next stretch of this one: "Play it again on Survivor 52"), and **"Where everyone is" is "Who's seen what"** (the sheet with everybody on the
  couch and how far each has watched). The looks pass proposed both; they go in with the user's yes to its four sets of pages (Dec 24, 9:13 AM), as the main session relayed it.
- Changed everywhere they were said: the screens, what a screen reader says, the checks and tests, and the docs that say what the app has now. Files, functions and data attributes keep their names (`where-sheet.tsx`, `ranItBack`), and so do dated
  records and the user's own words, so an older note may still use the first ones.

## 2026-12-31 · A captain is something you switch on; once on, there's always one (BACKLOG 1186)

- **The user's words, first:** "I think shared drafts should have the captain (multiplier on by default as it protects ties. Can't pick same captain twice in a row? Maybe not by default but it's a good twist)".
- **And then, the same day, which is what holds:** "Maybe I was over zealous about having it in by default. I don't want it to spoil game 'oh you had Mike a immunity challenge beast, of course you'd captain him'. In other words
  it's a good game mechano but default it might result in some runaway winners."
- **So no new game has a captain.** In Start a game it's the first of the Extras, a ×2 on one face: "Captain counts twice". One tap puts it in, another takes it out. Randomize rolls it now and then; a game typed in words has one
  when the words ask. A game without one shows nothing of it on any page: no mark, no line, no empty place.
- **Switched on, it's a new captain each time, and that can be switched off** ("A new captain each time"). Played through 51 seasons: with the same one allowed, whoever has done best so far is the same person as last time 61 times
  in 100, so the choice is obvious and hardly matters (whoever leads halfway wins 65 times in 100, where it's 66 with no captain; no runaways, no comebacks). With a new one each time it's a real choice: the leader halfway wins 61,
  and the finale changes who wins 10 times in 100 instead of 2. With one of yours left, they can be it again.
- **Nobody has to do anything.** Until you choose, your captain is your first pick who's playing that episode, in the order you picked. Choose somebody and they stay it till you change it (or till the next episode, when it's a new
  one each time); when they go home or sit, it's your next pick who's playing. This undoes two entries above: November 19's "Nobody is named captain for you" and December 22's "Pick a captain" as a move that's due.
- **Why that changed:** that answer was ours, while the user's wasn't in, and it made a chore that cost somebody double points each time they forgot.
- **Why the order you picked in, and never points so far:** over 70 seasons, when everybody's captain is whoever has scored most, everybody has the same one and no tie is broken. And points are put right later, which would
  change who it had been. The order is fixed the day the team's made.
- **Any kind of team can have one:** a lineup's starters, a whole team that counts, and best ball (the captain's points are doubled first, then the best few count). Not where points don't decide it (Buy and sell, a place, the last
  one standing), nor a lineup that locks a game at a time.
- **One mark, one word, everywhere:** a small dark ×2 in the top left corner of one face, and "Captain" in words where there's a line for it. The top right is the i's. Never a white block (BACKLOG 575.3), never over a face or a name.
- **A big team's faces swipe sideways** (the user, the same day: "if the number of players in the game is a lot, we could maybe have some horizontal swipe scrolling for the rest of the players that don't fit on the screen"). Up to
  five sit beside the words; with more they're one line across the phone, sized so the last one you can see is always cut in half by the edge. Whoever you make captain goes to the front, and the row goes back there with them.
- **Somebody who joins late** starts with the first they picked, as in any team, captain or not (they had nobody starting before).
- **A captain put in partway** counts from the next episode: nothing already played moves. No game from before this has one.
- **Somebody else's captain shows exactly where their lineup does,** and is hidden wherever it is.
- **None in a lobby or a sport's pick-up game:** nobody makes those up, so nobody's there to switch one on.
- Rejected: the top scorer named by itself (above); a second tap on a face in the wall to name them (that tap takes them off the team); a page of its own to choose on.
- Rests on: `src/lib/game/state-logic.js` (ActiveRosterLogic.captainFor, PickOrder), `src/lib/game/game-spec/schema.js` (canCaptain, withCaptain, captainFits), `src/new/ui/captain.tsx`; tests/captain.test.js; scripts/dev-test/check-captain.js.

## 2026-12-31 · Secret Traitors is dropped (BACKLOG 1165)

- **The user's words:** "I'll be honest, I still don't understand 'secret traitors' gametype." And tonight: "Also didn't we drop secret traitors game mode?"
- **No new game has it, whichever way a game's started:** not a tile, nor on the wall for a season or a night, nor in the ready-made games, a draft's extras, Randomize, the games a season's played back as, the games made for a season, a game
  typed in words (the nearest that play are offered), what the front page types as somebody's idea, or Play it again once one's over.
- **One that's going plays to its end as it is:** its page, its settings, the deal, the reveal and its points. Whatever else it could be changed to, it still can. The Traitors, the show, and questions about who its Traitors are, are untouched.
- **How:** the same hold as a game with no screen for its next move (`src/lib/game/start-gallery/no-screen.js`, `roles`), which now lets a game keep what it has (`had`). The engine and its tests stay.
- Worth having again only as a game between four or more real people who vote on who it is each episode (the recommendation in 1165), as a new game, not this one.
- Rests on: tests/no-screen.test.js, tests/secret-roles.test.js.

## 2027-01-01 · One game with money in it: Salary cap, three people for $100

- **The user's words:** "It just confuses me a bit to have the same team because I feel like I am only forced to change my roster if someone goes home rather than having a 'stacked team'", "is it just a limiting mechanic on what you choose, or does the money
  you 'spend' have any factor?", and then: "I'll take your rec for salary cap. But just keep in mind the possibility of 2 or more players going home in one episode, should be able to replace all right?"
- **The rule, whole:** three people for $100, change one each episode. What you paid is what they cost while they're yours, and it all comes back when you change them or they go home. Somebody new costs today's price. Money is never points.
- **However many go home, every place is filled,** and your change is besides. An empty place is the only thing anybody has to do; left alone, the app fills it with the dearest that fits.
- **"On a budget" and "Buy and sell" are this one game now.** Neither is a tile, on a wall, among a draft's extras, rolled, typed as somebody's idea or read from words; typing either, or "stock market" or "daily fantasy", finds Salary cap, and
  Play it again on one makes a Salary cap of as many people for as much money. One that's going has its own page, prices and settings to its end.
- **Its own numbers:** how many people (2 to 5), how much money, how many changes an episode (none, 1, 2, any of them). The dearest price goes with how many people. Nothing else goes on it: no captain, head to head, twist, teams, questions or stages,
  because its page is three people and what they cost, and there's nowhere on it for more. Half a season, one episode, a finale that counts double, only some moments and computer players do.
- **How:** `start-gallery/no-screen.js` (`pricesMove`, `paidAnd`), as Secret Traitors was dropped; `start-gallery/index.js` (`GOES_WITH_PAID`). tests/no-screen.test.js holds every list to it.
