# Plan: Tonight as marked chapters (mock E)

> **Status (December 31, 2026):** live since November 29 (bf544832), then replaced by Tonight A 2.0 (release 2, December 22).

The user's picks, 2026-11-28 (docs/design-round/decisions.md, the three entries headed that day "Tonight is E…", "Someone who watches
sees the couch's games…"): Tonight tells the episode up next from the one you last watched at a glance, the same order every night, for
someone in games, someone who watches while the couch plays, and someone who watches a show with no games.

## Read first

- The look and every situation: the mock `.impeccable/mocks/tonight-split/index.html` (frames `e-*`; `E()`, `cardE()`, `headerE()`,
  `couchE()`, `joinE()`, `motionE()`), its story https://claude.ai/artifact/6D5FYyWtzGSjTFyfHhf9H5 (version 2).
- Why: `docs/design-round/tonight-split-spec.md` (R1–R5), `tonight-e-evaluation.md` (the structure check and its fixes),
  `tonight-e-motion-pfd.md` (the motion rules and moments).
- Today's code: `src/new/show/tonight.tsx` (the page), `start-card.tsx` (the Start card and `startSituation`),
  `src/new/screens/show-space.tsx:278-318` (where the Start card and the strip sit, above Tonight's own content), `progress.tsx`
  (`ProgressControl`, `Ruler` at :321), `night.tsx` (`YourNight`, `JoinRows` at :845), `stats.tsx` (`StatsCard` at :112), `games.tsx` (`PlayIt` at :704).

## The page, top to bottom

1. **The header, as today**: the mark line, and the timeline with its faces. New: under the timeline's numbers, the episode you last
   watched is a filled chip and the one up next an outlined chip, red while it's on air (the number under the chip isn't drawn twice).
   Each chip is a button: it scrolls to its chapter and its chapter's mark sends out one ring.
2. **Show-level things, as today, above the chapters**: Seen it?, Following / Add to my shows, a streaming season's drop.
3. **The episode up next** (on the page's ground; everything you can do lives here):
   - The card. It's the Start card on a night with an episode for you, now led by its mark: an outlined square with the episode's
     number, ringed red while on air, beside the kicker and "Episode N". The kicker's first word is "Tonight" only when it airs tonight,
     else "Up next".
   - **New: caught up with nothing on**, a short card in the same place: the outlined mark, "Up next · Wed 8:00 PM · in 4 days",
     "Episode N", and Watch along as a quiet button with the day (today this night has no card, and Next · Ep N sits below Last time).
   - Then Before you watch (the strip's plate), the own-pace plates and catch-up strips, the reminder ask, the next episode's quick games
     and games to join (`JoinRows`), its bingo, Watch it together, and "Episode N airs Sat" when you're behind. That's NextEpisode's
     contents, moved up and without its own heading.
   - `OnTonight`'s heading goes: its bingo row joins this part. That's the empty "EP 4 · On air" heading a watcher sees today.
4. **You last watched · Episode N** (a darker chapter, `--rail` ground):
   - Its heading pins while you're in it: the filled mark, "You last watched", "Episode N", when it aired, and a chevron. The heading
     opens that episode's page.
   - Under it, Last time's contents without its own "Last time · Ep N" heading: the wait for results (`AfterEpisode`), Fill it in,
     the Out plate, the write-up, your games' results (`YourNight`, "Your games"), stat of the week, the GIF, Discuss and recap.
   - **New, for someone who doesn't play** (the user's yes): "The couch's games", one row per couch game on this season: its name and
     colour dot, the faces, a line (who's still in, or who had the night), and the leader or count on the right, all **as of the
     viewer's own mark**. A game they can still join ends "· join from Ep N". A row opens the game's page.
5. **The season so far**: Stats, headed by the timeline's own solid run (a short bar, "1–N"), then Play it for someone with no game
   on the show. When there's a game to join, Play it is dropped: the Join row is the way in.

## Motion (`tonight-e-motion-pfd.md`; DESIGN.md's Motion section)

Transform and opacity only; none of it under reduced motion, where the page is the still design.
- **On open** (once, under 0.9 s; nothing waits on it): the timeline's run draws, the filled chip settles, the outlined chip rises, and
  a copy of the outlined chip travels to the card's mark (the one authored moment), with the kicker and title under it.
- **The live ring** around the card's mark and the timeline's chip, in step: the only loop, paused offscreen.
- **The rail heading pinning**: its mark settles; the chapter's first rows rise in once.
- **Stats in view**: its run fills from left to right.
- **A chip tapped**: a smooth scroll to the chapter, then one ring on its mark.

Add `tonight-e` parts to `scripts/dev-test/check-motion.js`.

## Slices (each its own commit; tsc + eslint + the focused checks per slice)

Done: slices 1 and 2 in one commit (the chapters and the marks), except the timeline's chips as buttons (see Noticed). The marks'
class is `nd-ep-mark` (`nd-mark` is nav.tsx's view-transition boundary: position fixed, 1 px, invisible).
Done: slice 3, with no server change: `?others=1` (couchOthers) already reads the couch's games you don't play at your own mark
(`CouchGames` in night.tsx). Play it stays for someone with a game to join: while the episode's on, the Join rows aren't on the page.
Done: slice 4: the motion (chapters.tsx's useArrival, the pin, the rise; new.css's Tonight block), checked by
`scripts/dev-test/check-tonight-motion.js` (arrive, pin, again, reduce: 12 checks). Only the card's ring breathes; the timeline's
chip stays still (the design round's open "two rings" item, settled that way).
Done: slice 5, the story: https://claude.ai/artifact/Kd4P732XoYziMutstATaSC (real renders on :3013; the motion filmed with
`check-tonight-motion.js --film`). Waiting on the user's look; nothing pushed.
Changed after the story (2026-11-29, the user's word): the card's mark no longer flies in from the timeline; the rest of
the motion stays (decisions.md).

1. **The chapters, moved.** Reorder Tonight into the three parts: NextEpisode's contents above, LastTime + AfterEpisode + Fill it in +
   YourNight inside the rail chapter with its pinned heading, Stats with the run mark, Play it last. Drop OnTonight's and Last time's
   own headings. `show-space.tsx` keeps the Start card and the strip above `children`; they're the top of the first part, so the part
   continues into Tonight's content (one wrapper, or the order kept and the rail starting in Tonight).
2. **The marks.** The card's square on `StartCard`; the short caught-up card (a new `UpNextCard` for `startSituation` → null with an
   `upNext` that isn't on); the chips on `Ruler`; the chips as buttons.
3. **The couch's games for watchers.** Needs data: per couch game on the season, its line as of the viewer's mark (leader and score,
   or who's still in). `GET /api/couches/[couchId]/games` has the games but no standings. Add a field computed with the same
   spoiler boundary as the game's page for a non-member (results only through the viewer's `seen_through`), or a small new read.
   Test it: someone behind sees no later episode's result.
4. **Motion**, and check-motion's parts.
5. **The story.** Real renders at 390: three people (in games: `new-fixture.js`'s Survivor; watches while the couch plays: needs a couch
   game on ZT Traitors that riley isn't in, so extend `story-watcher-tonight.js` with `--games`; watches with no games: today's
   script), each on air, three behind and caught up, before and after, with the motion filmed (`story-mock.js --video` is for mocks; a
   filmed real render needs `motion.js`'s `open({ motion: "on", video })`). Published as an Artifact; then pause for the user.

## Noticed, not fixed

- Caught up, today puts Last time above Next (slice 1 fixes it).
- A watcher sees an empty "EP 4 · On air" heading today (slice 1 fixes it).
- ~~The timeline is one button, so its chips can't be buttons inside it.~~ Built 2026-11-29: the ruler is a wrapper, its door to
  where everyone is a cover button, the two marked chips doors of their own over it (progress.tsx goToChapter: a smooth scroll, then
  one ring on the part's mark). Side by side (caught up), each chip's tap area is about 24 x 40 px: WCAG 2.2's minimum, no more.
- `check-new-stats.js` fails four Cast tab checks (Your team, who's out says when, a face's story) with or without this work
  (run 2026-11-28 with the changes stashed): not this plan's, for whoever owns the Cast tab.
- The user's :3000 dev server served the new JS but not new Tailwind classes on 2026-11-28; a second server (NEXT_DIST_DIR=.next-e,
  port 3013) had them. Shots for this plan were taken on :3013.
- The timeline's faces slide into place by `left` (progress.tsx `data-ruler-mark`, transition-[left]), against DESIGN.md's
  transform-and-opacity rule; check-tonight-motion.js skips it. For whoever next touches the ruler.
