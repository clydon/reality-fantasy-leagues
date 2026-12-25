# Somebody's out, and a game's settings: building slices 1 and 2

2026-12-25, read from `release-520`. Held till the user has answered: A for the settings page (slice 1), the yes for their Traitors league (slice 2). The shared new person is slice 4's. The look is `replacements-spec.md`; the parts are
built and take plain data (`src/new/manage/rules/`, `src/new/show/replace/`).

## Slice 1: the page says the game

Screens and one read. No rule, score or setting changes.

**Now** the page asks six times besides Home, the last four waiting for the first two, and each reads every game you run on the show: **95 queries, 25 trips in a row, 72 KB, 0.8 s** at live's 16 ms a trip, before live's slower work
(measured on a copy).

**One read instead**, `backstage/game?couch=&game=`: that game alone, nothing asked after it, six trips in a row at most. It sends, as far as whoever's reading has watched:

- **What the six do now**, for one game: sizes, pace, lock, length, joining, questions, moments and who hasn't set theirs (`settings`, 14 trips deep); its people (`members`); somebody asking to join, a draft to start, somebody the results
  never sent home (`backstage`); how somebody's replaced (`waivers`, 11 deep); its newest change (`changes`); that you may put it away (`end`).
- **New: the sentences, and every setting, as data**, from a pure file off the game's spec and settings (Start a game uses it later). How it's won, the draft's kind, forgetting, a captain, ties, an odd number of you, trades and playoffs are
  in the spec and never sent.
- **New: what's usual** for each setting, from the game's own base (`recommendedOf` knows three sizes).
- **New: what a choice would do**, in your own people: who's lost somebody, and the order each "who goes first" would give, with points.
- **New: faces** for the small pictures, one of them out; and two things worth points.

A save answers with the same page. Today every save asks for everything in the app again (`useAfter`).

**Files.** New: the route, `src/lib/server/manage-game.ts`, `src/lib/game/game-sentences.ts`, `src/new/manage/game.tsx`. Server: `backstage-games.ts`, `backstage.ts` (its jobs, out of `backstageRead`), `backstage-members.ts` and
`league-changes.ts` share their one-game halves; `screen-parts.ts`. Screens: `backstage/game-settings-page.tsx` asks the one read and keeps its title and Back; the choices in `backstage/settings.tsx` go inside the sentences;
`manage/people.tsx` and `jobs.tsx` are given their data; `data.ts`.

**Thrown away.** The rows and the reasons under them (`SettingLine`, `PaceCards`, `TeamSize`); Relaxed, Standard, Strict and Fine-tune (`WaiverSettings`); `WaiverRule`, `WaiverJob`; the waivers job wherever it's said (here, Games you run,
the show's strip). **Kept for now:** the week's own tools (pick for somebody, run, undo, open a window), as they are, behind one row at the end of "When somebody's out" in Every setting. They go in slices 2 and 3.

**Checks**
- New test: all 57 kinds in the gallery and each sport's defaults have sentences: statements, two lines at most at 412, no waiver words on a show, choices behind every raised piece.
- One call as the page opens, counted in a browser; `trips.js` on it.
- Somebody who runs it and is behind sees no name, order or episode past where they are. (Today: "Last run, after Episode 11", to somebody on Episode 7.)
- `check-game-settings.js` rewritten. Twelve more scripts use its handles, so the sentences keep `data-setting-line`.
- Each real screen beside its lab frame, at 412 and 320.

## Slice 2: a tap and it's done, where teams are shared

**No week at all.** A place is yours to fill from when you've seen the episode that emptied it till your next one starts. It's read on your own copy at your own mark and written at your own episode, so it counts from your next one
(BACKLOG 130; it's why the user's league never asked them). Forget, and the best one free comes in as that episode starts.

**For** shared show games that replace every time, or once you can't play your number: lineups, best ball, a cap, a market. A game that waits for the merge, one-of-a-kind teams and every sport stay as they are. **Nothing to store for running
games:** what's owed is whatever's empty now, and a pick only counts forward, so nothing played can move. A week open the day it lands has its claims taken there and then.

**The server sends, new** (`waiver-view.ts`; the same in the reveal's answer, so its last slide asks nothing):
- who comes in if you don't, by the engine's own pick (the page works it out for itself today);
- by when, as a time or as your next episode, and the first episode they'd count in;
- who you've picked, and that it can still change;
- for Compare, every episode's points (the last eight today) and the two or three things that earned most.

**One write**, `leagues/[id]/replace`: who's out and who's in, or nobody to take it back; whoever runs it sends a friend's seat. Saved at once, with a line in Recent changes to undo.

**Files.** Engine: `state-logic.js` (what's empty for a seat, taking somebody, taking it back, the fill; `due` opens no week; `benchFill` puts whoever came in where the other one was), `bot-logic.js` (computer players choose as they catch up),
`seat-done.js`. Server: the route; `waivers.js`, `db.ts`, `db/waivers.js`, `reveal.ts`, `bots.ts` (the fill, live and as you move on); `season-waivers.ts`; `episode-view.ts`; `action-items.js`, which asks somebody at their own pace for a
lineup or a pick, never a replacement; `waiver-pushes.js`, `backstage.ts`, `cards.ts`, `game-view.ts`. Screens: `replace/*` for `ReplaceSheet`; `reveal.tsx`, `reveal-slides.tsx`; and every link to the Waivers page (`your-move.ts`,
`moves-run.tsx`, `games.tsx`, `game-page.tsx`, `dock.tsx`, `board.tsx`, `league-moments.tsx`, `if-you-like.tsx`, `old-addresses.ts`). Start a game: for these games the rows that no longer do anything go, and swaps start off.

**Thrown away, for these games.** Weeks, private claims, runs, free agency; the Waivers page, How waivers work here, "Waivers ran" and its row under an episode; the six-hour reminder, and "waivers close at 8 PM · Reveal Ep 7 first" (BACKLOG
862). The code goes when no show game uses it (slice 6).

**Checks**
- Engine: a game made on a season that's aired runs nothing. On Episode 5 with somebody gone: one place, filled from whoever's in at 5, counting from 6, and Episodes 1 to 5 the same to the point. A friend further on is never given away;
  computer players are never ahead; somebody who comes back before you've picked closes the place (`PLAN-returns.md`).
- `compare-totals.js` on a fresh backup: no league moves a point.
- `due-check.js --pace=live,strict,own`: what's said to be due is what the engine takes. `check-waivers*`, `check-own-pace*` and `waiver-pushes.test.js` for what stays on weeks.
- Played through by the E3 driver, live and at your own pace: a couch, alone, and with computer players.

## Settle before slice 2

1. **Swaps.** Where a shared game has them on, the same write with somebody who's still in, counted from your own last one. If it isn't in this slice the week has to stay alive for it, so I'd put it in.
2. **The list comes with it.** Pick for somebody and Undo live on the page this slice takes away, so Replacements arrives here for these games and in slice 3 for the rest. It was slice 4; there are seven now (`replacements-shape.md` §12).
3. **One line in the pictures is wrong.** "Kilby scores for you from Episode 8" isn't so where only three of your five score. There it's "Kilby can play for you from Episode 8".
