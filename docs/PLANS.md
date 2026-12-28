# Plans

Every plan and working doc, with its status, and the order of the big work. Written 2026-11-19 after an audit of every plan
against the code and git. Each plan file now opens with a dated **Status** line that says the same as its row here.

The small and medium work is in [BACKLOG.md](BACKLOG.md); what's live and in flight is in [HANDOFF.md](HANDOFF.md).

---

## The order of the big work

1. **Dated work** (BACKLOG's "Dated"): before Survivor 51's Ep 10 (Wed 2026-11-25) and its finale (Wed 2026-12-16).
2. **The quick sessions** (BACKLOG's "Now"): stale checks, small engine fixes, a UI polish pass, the Designs-needed words batch
   and the production check-ups. Any session can take one.
3. **The branch in flight:** the local game writer (156). It waits on the user, then merges. (Game preview merged on
   2026-11-20 and is live behind the desk's switch, still off: BACKLOG 155.) The writer's way on is decided (2026-12-05): [PLAN-describe-anything.md](PLAN-describe-anything.md), started that day.
4. **Sports in good shape** ([PLAN-sports-ready.md](PLAN-sports-ready.md)), a lane of its own beside Start a game: first the
   data you can trust and the rules a season game needs (its Phases 0–2), then a whole recorded NFL season replayed as the gate
   (Phase 3), then the design round's step 10, Sports in full (Phase 4), then live points (Phase 5). Its words pass (4.0) can
   ship any time. The user answered BACKLOG 212–219 on 2026-11-19 (own pace for sports, 218, against the recommendation); 175
   still waits.
5. **Start a game, E3**, in [PLAN-start-a-game-redo.md](PLAN-start-a-game-redo.md): C8 (the 2-on-1 head to head) first; then
   the pair and pick-many answers (BACKLOG 94), stages that take turns (160), the overall by places (84), the creative ask and
   instant answer choices in Describe, and cast properties' chunk 7. Then E5–E10.
6. **Settings, the overhaul** ([PLAN-settings-overhaul.md](PLAN-settings-overhaul.md)), a lane of its own (the user,
   2026-11-20): every settings place in the app cut, re-homed on what it's about, and renamed in plain words; Backstage retired
   or thinned and renamed; the desk's pass last. Round 0 (the map, the cuts and the shape, rendered; it builds nothing) can
   start now. Rounds 1 and 2 are live (2026-11-20, 2026-11-21). Round 3 (running a game) can start: the sports lane's
   `sports-playoffs` (2.7, 2.8) is merged (1484417a, 2026-11-21).
7. **Design rounds from the explorer's Designs needed:** answers that settle (BACKLOG 139), waivers (140), then a game in
   stages (141, after `preview` merges).
8. ~~After the finale: remove the classic app (step C, BACKLOG 45)~~ done 2026-12-23 (branch `old-design-out`; its database half is 802); then S3 (177) and R3 (178).
9. **A15, live calls on the episode's clock** (BACKLOG 179), then the watch-along round (built and live 2026-12-04:
   [PLAN-watch-along-split.md](PLAN-watch-along-split.md)).
10. **The design round's step 11:** the story-show flavor (once a story show can be added and played). Step 12's couches, account
    settings and Where you are's eight controls are now the settings overhaul's (6), and its tour was taken out (2026-12-25).
11. **The design sweep** (the explorer plan's §6B): every game's every screen, once `preview` has merged, the Designs-needed
    rounds have run and review packets exist.

The gameplay explorer's own steps run alongside, when a step above needs them (the explorer plan's "Next").

---

## Active

| Plan | Status | What's next |
|---|---|---|
| [design-round/replacements-build.md](design-round/replacements-build.md) | The user said yes, 2026-12-25; built the same day: shared teams (`levers`, `levers-fixes`), then one of a kind, your own pace, the merge and the end of Waivers for a show (`levers-3`); nothing live | Somebody of yours is out: pick someone new, a tap and it's done. Slice 7, a sport's own, is designed no further than `replacements-shape.md` |
| [design-round/one-room-shape.md](design-round/one-room-shape.md) | The user said yes, 2026-12-25; steps 1 and 2 built the same day (branch `one-room-1`, from release 5.21, for 5.22), and the first piece of 3 (branch `one-room-2`, migration 0522); nothing live | Every watch along is a room: the couch's switch and Just me, one word for it, then the letters on the couch's own (step 3: a friend's way in and the talk are built for a game; the questions and an episode are next), What we're playing (step 4, the main session's), the ground before it starts, and with anybody |
| [PLAN-ways-in.md](PLAN-ways-in.md) | The user said yes, 2026-12-24; slices 1a, 1b and 2 being built (`ways-1a`, `ways-1b`, `ways-2`), nothing live | A party for tonight, a game and nothing else, a couch for good. 1a first ("Just this game" on somebody's sheet, and every door shut), then a game's own link, then the picks that go on, within a week of it |
| [PLAN-show-library.md](PLAN-show-library.md) | Built, with release 5 joined in (2026-12-23, branch `show-library`); its release page is [RELEASE-LIBRARY.md](RELEASE-LIBRARY.md) | The release (Thursday, Dec 24), then the first five seasons on the user's word; an agent's way in after it |
| [PLAN-returns.md](PLAN-returns.md) | Live since release 5.20, 2026-12-25 | Somebody who leaves and comes back, in the engine and on the pages; the user said yes to its five answers on December 24; to go live December 25 |
| [STRUCTURE-AUDIT.md](STRUCTURE-AUDIT.md) | Should each screen not redone yet exist, and where: a verdict each, eight choices drawn (2026-12-23). Answered: 4 and 7 yes, 2 its aim, the rest not picked that day and still open |
| [PERSONA-PASS.md](PERSONA-PASS.md) | The whole app walked as Grandma and the data lover, scored and ranked (2026-12-23); its small fixes, and the own-pace reveal's full night, are on branch `persona-pass`, not released | 700 and 701 (its first and third) are built on the same branch; then the user's order for 702 to 709 in BACKLOG |
| [PLAN-game-types.md](PLAN-game-types.md) | Lanes 1 to 5 built on `redesign` (2026-12-21, lane 5's end cuts release 1); lane 6 (sports) on its branch; the grid https://claude.ai/artifact/Dmy16PfBUqTyrGPPx4U7bd | The gallery pass and short games (BACKLOG 614) on `redesign`; lane 6's remaining parts |
| [design-round/redesign-map.md](design-round/redesign-map.md) | The general redesign (the user, 2026-12-18): the map of today done 2026-12-19, nothing designed yet | Piece 1, the sports game you tap, then the other five pieces in the map's order; each a design round (DESIGN-PROCESS.md) and a pause |
| [PLAN-speed.md](PLAN-speed.md) | Steps 1 and 2 live (release 2.1); steps 3 to 8 built and proven with release 3 merged in, on branch `speed` (2026-12-22): the release after release 3 | Home, Tonight and Games well under 2 seconds on the live server: connections kept open, pages kept on the phone, less work a read, fewer waves. |
| [PLAN-settle-once.md](PLAN-settle-once.md) | A plan (2026-12-17, the user's ask after Vercel's free CPU ran out); the first fixes are live (d46ee7dc), the restore fix too (15bd90fb). Step 1 live (d389093c); its script on production waits on the user, and its decisions | A game scored when something happens in it, not when someone looks: what a game carries, one call per screen with pages as files, cards, live nights. Step 0 (the restore fix, built; the sports checks, 485; a CPU budget), then Step 1. Since: steps 0.3, 2b, 3 (every screen, the CPU pass after the release on branch `cards`) and 4a; Step 7 (one ask for what changed) designed, for review |
| [PLAN-at-risk.md](PLAN-at-risk.md) | Part 1 live (2026-12-15); part 2 in the backlog | Which way out counts (murdered, banished, any) is live; its rough spots are BACKLOG 478; the "at risk" label starts with a measure (BACKLOG 479) |
| [PLAN-later-start.md](PLAN-later-start.md) | Parked by the user (2026-12-15, BACKLOG 477); nothing built | Start a game at a later episode without spoiling it; its step 1 closes a spoiler live on the Join sheet today |
| [PLAN-monetization.md](PLAN-monetization.md) | Direction set by the user (2026-12-21); the price and the wait ads are open. Step 0 (tracking AI use) is release 1.4, ready | Autopilot: one payment for a show's season, for the whole couch; everything stays free the do-it-yourself way; the bot looks once an episode, never twice for what's settled. Next: step 1, look once |
| [PLAN-diy.md](PLAN-diy.md) | Discovery done (2026-12-13, the user's ask), direction with the user; nothing built | Free and do-it-yourself: every AI use with one consistent free way, any couch member able to keep a season going, trust between couches, results shared across the app. Takes the do-it-yourself half of the parked PLAN-ai-access.md. Next: the direction interview, the baseline walk's findings, the phone tests. |
| [PLAN-create-a-game.md](PLAN-create-a-game.md) | B0 to B5b built (2026-12-07/08, not pushed); B6 next, as PLAN-e2e-games.md's E2 to E4 | The build: the sheet, the setup, the pictures, the watch along, sports, How it plays. Replaces BACKLOG 316; closes 428. Icons: 429. |
| [PLAN-e2e-games.md](PLAN-e2e-games.md) | E0 done (2026-12-08); E1 next | Every playable idea in ENGINE-CAPABILITIES.md made in the UI, played through a taped season, looked at mid-season and at the end. |
| [PLAN-start-a-game-redo.md](PLAN-start-a-game-redo.md) | Active | Rounds 1–5, B1–B4, E1, E2 and E3's first slice live 2026-11-19. Next: C8, the rest of E3, then E5–E10. |
| [PLAN-games-due.md](PLAN-games-due.md) | Live with release 5.7 (2026-12-24), and the faults before it with 5.5. Part 4 on `games-due`: a sport's fixes go up in 5.8; the game's own page, Home's missed pick and "If you like" for trivia and calls wait for the user to see them | What do I do, when is it due, where do I go: every place that says what's due held to one truth by a check, then the walk as Josie and the drawing |
| [PLAN-talk.md](PLAN-talk.md) | **Picked 2026-12-23 (way C); slices 1 to 3 live (5.8 and 5.13); 4, the one Chat, built and waiting for the user's look.** Branch `talk-round` | Talk as one conversation: one guard over every word anybody typed, each line kept with its episode and minute, the episode's page telling the night with what was said, one Chat for the couch, answering. Migration 0510; BACKLOG 850 to 859 |
| [PLAN-play.md](PLAN-play.md) | Slices 3, 4 and the moods built on branch `games-page` (2026-12-23), not merged: Games, a page of its own (your games in a row, then the wall), the replays kept for everyone (migration 0498), and Start a game opening on one game already made ([first-card-shape.md](design-round/first-card-shape.md)). Slices 1 and 2 built on branch `play` (2026-12-22), merged into release 5: a picture in every game's card and its step after a reveal; every kind's line; the wall (`/desk/wall`) and its release check | The user looks at the story; then the merge into release 5 |
| [PLAN-game-preview.md](PLAN-game-preview.md) | Live behind the desk's switch (merged 2026-11-20) | The switch, still off (BACKLOG 155; [PLAN-preview-release.md](PLAN-preview-release.md) step 17), then A or B for the drill-ins. |
| [PLAN-describe-anything.md](PLAN-describe-anything.md) | Active (2026-12-05, the user's go); the small ask live for shows and sports (2026-12-06), our model not first yet | Any game from anyone's words, cheapest and accurate: the blind bank (D1), today's GPT baseline (D2), GPT's small ask (D3), "Did you want this, or that?" (D4), our model hardened (D5), hosted (D6), learning from GPT (D7). |
| [PLAN-local-game-writer.md](PLAN-local-game-writer.md) | Active, on branch `writer`; taken in by PLAN-describe-anything.md (D5) | Merge (BACKLOG 156) as D5's first step; the way on is decided: our model first, GPT as the backup. |
| [PLAN-sports-ready.md](PLAN-sports-ready.md) | Active (Phases 0 and 1 but 1.1's screens, and Phase 2's 2.1 to 2.8, merged and live: 2026-11-20 and 2026-11-21, 1484417a) | 4.1 (what the design round needs: each family's data in the game view, provisional and live points' small read, event sports reachable, fixtures), then Phase 3 (a real season replayed). 1.1's part 4, the live screens, is the design round's page 2. BACKLOG 175 still waits. |
| [PLAN-front-door.md](PLAN-front-door.md) | Built but for the wall's card (part 1's season, part 2's fourth question); checked and ready in release 4.3 (2026-12-23, [RELEASE-4.3.md](RELEASE-4.3.md)) | gameyourshow.com for somebody who isn't signed in: a question to answer before there's anything to read. Then a new person's first evening: what you watch, who you are, who with, a first game; and one next thing on a hub that's still empty. Left: the wall's card in both, on release 5. |
| [PLAN-hub.md](PLAN-hub.md) | All seven slices live, everybody's since 2026-12-24. The older Home and its switch are out on branch `old-home-out` (2026-12-25, "One Home"), for the release after 5.21. Left: the two columns (BACKLOG 985) | Channels: one show fills the phone, a row of posters changes it |
| [PLAN-sports-couch.md](PLAN-sports-couch.md) | Settled (2026-11-22), not started | A1, the hub's scores strip under the guide bar (round 3's design), in a lane of its own; E1 (March Madness) must work by 2027-02-26. |
| [PLAN-sports-lines.md](PLAN-sports-lines.md) | Settled (2026-11-22), not started: Phase D of PLAN-sports-couch.md | ESPN only, no paid API. D1 (reading the whole line) can go any time. |
| [PLAN-team-logos.md](PLAN-team-logos.md) | Settled (2026-11-22), not started; the Terms drafted ([legal/TERMS-draft.md](legal/TERMS-draft.md)) | L0 (stop drawing ESPN's team logos for defenses) can go any time; L2 (making support@ and copyright@ receive mail) is the user's; the DMCA filing is skipped for now (the user, 2026-11-22). |
| [PLAN-GAMEPLAY-SCENARIO-EXPLORER.md](PLAN-GAMEPLAY-SCENARIO-EXPLORER.md) | Partly done | Its status table and "Next" list at the top; Designs needed (§6A); the design sweep (§6B). The working guide is [GAMEPLAY-EXPLORER.md](GAMEPLAY-EXPLORER.md). |
| The design round ([DESIGN-PROCESS.md](DESIGN-PROCESS.md), [DESIGN-ROUND-PACKET.md](DESIGN-ROUND-PACKET.md), [design-round/](design-round/)) | Steps 2–9 live | Steps 10 (Sports in full, now PLAN-sports-ready.md's Phase 4), 11 (story shows) not started; 12 is PLAN-settings-overhaul.md's, and its tour was taken out (2026-12-25). decisions.md is the record; an index of the folder is BACKLOG 153. |
| The show games redesign ([show-games-build.md](design-round/show-games-build.md), the build's entry page) | Designed and approved for building (2026-12-01); branch `show-games-design` (docs, the mock's tools), not pushed; nothing built | Lane A: slice 1, the game page as a fantasy league page, yours first, for every designed kind, with the stats table as redesigned ([stats-table.md](design-round/stats-table.md), chosen 2026-12-01). Lane B: the states not covered yet ([game-page-coverage.md](design-round/game-page-coverage.md)), reusing that table. BACKLOG 318-322; buying advantages paused as an idea (323). |
| [PLAN-watch-along-split.md](PLAN-watch-along-split.md) | Built and live (2026-12-04), W1 to W7: the show's watch along on the sports split, folding cards on both views, the cast card pinned first with its calm stats top, Score it by stage, covered results, marks across couches, full-word show columns everywhere | Its leftovers: BACKLOG 355 to 363 (360, the rulebooks' column names, the biggest; 362, a sports held read, first). |
| [PLAN-player-stats.md](PLAN-player-stats.md) | A plan with its design drawn (2026-11-30), settled with the user (2026-11-30): one stats table for sports and shows, at every pick (Pick · Stats), in the league's new Players tab and the show's Cast tab (Faces · Stats), and the person's page. Combines casual-r1b's switch, casual-backend's stats reads, casual-r1c's rules and casual-first's Part C | Phase 1 (the numbers, server), in a fresh session. |
| [PLAN-casual-first.md](PLAN-casual-first.md) | A brief (2026-11-26), settled with the user in an interview, not started: three design rounds (a sport is a show; the night in the order people use it, with Start watching and community scoring; where you stand). The Outlast timeline is paused | Round 1, a sport is a show (the user's pick). It re-scopes PLAN-sports-couch.md and PLAN-sports-ready.md's Phases 3 and 4, answers BACKLOG 175, and is PLANS order item 9's watch-along round. |
| [PLAN-casual-backend.md](PLAN-casual-backend.md) | A plan (2026-11-27), not started: the engine, server and data work Rounds 1, 1b and 1c need (sports reads, shows' sheets and stats from their own structure, then the builds: a call from any card, A-or-B questions, the rest of a week, lengths as data, start in one call, suggestions, the couch answering questions) | For a backend session while the design rounds wait on the user; Phases 1 and 2 can start now, Phase 3's steps each need the user's decision named in it. |
| [PLAN-settings-overhaul.md](PLAN-settings-overhaul.md) | **One door (2026-12-23): checked and ready in release 4.3 ([RELEASE-4.3.md](RELEASE-4.3.md))** ([design-round/settings-one-door.md](design-round/settings-one-door.md)). Rounds 0-4 done and live: Round 1 2026-11-20 (c440bf5f), Round 2 (ce891ba2), Round 3a (535e2ecf), 3b (af417333) and Round 4, the words and the ripple (03730f59), all 2026-11-21 | Round 5, the site admin's desk, when the user wants it (lane rfl-settings, port 3018). Backstage is retired (each game has Manage this game). The audit: [design-round/settings-audit.md](design-round/settings-audit.md). |
| [PLAN-tonight-e.md](PLAN-tonight-e.md) | Built 2026-11-28/29 on casual-backend, not pushed: Tonight as marked chapters (mock E): the episode up next on top every night, You last watched as a darker pinned chapter, the season's stats; the couch's games for someone who watches; motion (the flight taken out; a timeline mark tapped goes to its part) | Story https://claude.ai/artifact/Kd4P732XoYziMutstATaSC; waits on the push. |
| [PLAN-watch-along-talk.md](PLAN-watch-along-talk.md) | Built, and the user's yes (2026-12-23), on branch `watch-along-build`: goes out over release 5 ([RELEASE-WATCH-ALONG.md](RELEASE-WATCH-ALONG.md)). The watch along's chat with friends first and Reddit folded between them, its threads and how much, who's here, and one thing open over it at a time (your games, Tonight, the cast) | The six slices and the shelf. Next: a tap with no signal is never lost (BACKLOG 723 to 725) |
| [PLAN-lost-signal.md](PLAN-lost-signal.md) | Built on `lost-signal` (2026-12-24), and the ten holes an outsider found in it mended. What somebody taps in a watch along with no signal: kept on the phone, sent once, and a call answered in time counts up to five minutes after it closes, as in the party's rooms | The outsider's second read, then its release; a pick before a lock (BACKLOG 725) |
| [PLAN-live-view.md](PLAN-live-view.md) | A plan (2026-11-29), designs drawn (Rounds 2m, 2n), not started: the live view for sports as for shows, and Reddit's live thread in its line and room | Six slices on casual-backend; all can start (Reddit's ID in .env.local since 2026-11-29; Vercel's env before production). |
| [PLAN-design-system.md](PLAN-design-system.md) | A plan (2026-12-07, the user's go to write it); its proof committed on branch `design-system-proof`; not next | One place for every style and parts Claude can find, no rewrite: the lossless rename to named steps (1), the scale named (2), a ratchet lint rule (3), post-change requirements with a check (4), data.ts split by feature (5), layers and a boundary rule (6), story-then-refactor per shared part (7), the visible consolidation (8). Next: step 1 when the user picks it up. |
| [PLAN-sports-polish.md](PLAN-sports-polish.md) | A plan (2026-11-29, the user's direction), not started: the NFL's screens fixed and redesigned first, backend tidy first, mini design sessions where a fix can't change what's noticed first; the walkthrough (docs/WALKTHROUGH.md) before and after each step | Next, before the rest of BACKLOG 279-290: step 0 (the backend) can start now. |

## Partly done

| Plan | What's left |
|---|---|
| [PLAN-start-a-game-gpt.md](PLAN-start-a-game-gpt.md) | Its "Where this plan stands" table: A15 (179), R3 (178), S3 (177), C8 (next), C9 (172), L9's IR, FAAB, trades and other sports' slots. |
| [PLAN-new-design.md](PLAN-new-design.md) | Step C's database half (BACKLOG 802). The classic app itself is out (2026-12-23); everything else is live. |
| [PLAN-rulebooks-implementation.md](PLAN-rulebooks-implementation.md) | Phase 9 (retiring show_formats, league_rulesets and season_rule_changes): BACKLOG 802. |
| [PLAN-researched-survivor.md](PLAN-researched-survivor.md) | S3: Survivor 51 off the built-in reader (BACKLOG 177). |
| [PLAN-cast-properties.md](PLAN-cast-properties.md) | Chunk 7 (the redo plan's E3), and BACKLOG 132 and 138. |

## Parked

| Plan | Why |
|---|---|
| [PLAN-ai-access.md](PLAN-ai-access.md) | Tabled by the user (2026-11-16) until charging or ads are on the table, the bot is blocked or slow, or the couches pass a few dozen (BACKLOG 113). |
| [PLAN-lobbies.md](PLAN-lobbies.md) | **Pick a show, pick a lobby, you're in (the user, 2026-12-28).** Agreed in outline, being drawn and begun; the front page and the lobbies page wanted close by Thursday, December 31 | A video game's lobby list for shows and sports: watch along with the crowd, one-episode games with no account, longer ones and your own rules with one, bots that give their seats up, how you did, and one email |
| [PLAN-show-nights.md](PLAN-show-nights.md) | **What a watch along asks, by what the app can know.** Step 1 (opinions on a live show in place of the app's own calls) is live since 5.54 (2026-12-27, migration 0545). Steps 2 to 4: what people saw, scored at your own pace, the votes turning over. |
| [PLAN-show-night.md](PLAN-show-night.md) | The drawing is open again (2026-12-23: no hourglass, three things from the show and an Other, people's own predictions; sketches with the user). Slice 0 built on `guests`: our bot writes how every moment is asked and told, for every rulebook (migration 0499, the desk's Research section). The rest waits on their pick: Below Deck on December 28, The Traitors on January 14. |
| [PLAN-guests.md](PLAN-guests.md) | **Slice 1, playing alone, is live (2026-12-23). Slice 2, a room with friends by four letters, is being built on branch `rooms` (the user, 2026-12-23: "yes, start building the party rooms").** The rest is designed and drawn: gameyourshow.com/play, four letters and you're in, with no account and nothing asked of our server (the phone does the work, a room is a small notebook at Cloudflare); then a game's link, shows' rooms, public rooms (after advice on children), drafts. What a room can play (a blind draft, taking turns, squares, three picks), who's here, removing and votes. Slices, every threat with its check, what it costs. Still to draw: a show's night (Survivor first) and your own league games in it, only for you. Then the user: build it, or change it. |

## Done (history, kept for the reasoning)

Each one's Status line says what was built and when.
- **Games and the engine:** [own pace](PLAN-own-pace-games.md), [maker scoring](PLAN-maker-scoring.md),
  [late joiners](PLAN-late-joiners.md), [classic live scoring](PLAN-classic-live-scoring.md) (still how Outlast scores),
  [league types](PLAN-league-types-and-wiki-connector.md), [waivers v2](PLAN-waivers-v2.md),
  [mid-season waivers](PLAN-midseason-waivers.md).
- **Shows and research:** [getting it ready](PLAN-getting-it-ready.md), [rulebook research](PLAN-rulebook-research.md),
  [bingo bank](PLAN-bingo-bank.md), [show formats](PLAN-show-formats.md), [cast import prompt](PLAN-cast-import-prompt.md),
  [universal season cast](PLAN-universal-season-cast.md).
- **Sports:** [sports data](PLAN-sports-data.md), [sports by team](PLAN-sports-add.md).
- **The app:** [results settle on their own](PLAN-results-settle.md), [desk parity](PLAN-desk-parity.md),
  [up next](PLAN-up-next.md), [GIF reactions](PLAN-gif-reactions.md), [playtests](PLAN-playtests.md),
  [dashboard, invites and reclaim](PLAN-dashboard-admin-reclaim-invites.md).

## Superseded (history)

Built, then replaced, or overtaken before being built. Each Status line names what replaced it.
- **By the new design (the 2026-10-22 site mock):** [couch and episode night](PLAN-couch-and-episode-night.md),
  [league tabs](PLAN-league-tabs.md), [UX redesign](PLAN-ux-redesign.md), [UX declutter](PLAN-ux-declutter.md),
  [settings order](PLAN-settings-order.md), [league explainer](PLAN-league-explainer.md),
  [new-user onboarding](PLAN-new-user-onboarding-flow.md), [linked league groups](PLAN-linked-league-groups.md),
  [linked late join](PLAN-linked-late-join.md), [spoiler-free catch-up](PLAN-spoiler-free-catch-up.md),
  [rollout order](PLAN-rollout-order.md).
- **By the first evening** ([PLAN-front-door.md](PLAN-front-door.md) part 2): [the first-time tour](PLAN-first-time-tour.md), taken out 2026-12-25, and before it [guided tour](PLAN-guided-tour.md),
  [commissioner tour](PLAN-commissioner-tour.md), [practice round](PLAN-practice-round.md).
- **By rulebooks and our bot's research:** [admin shows rulebooks](PLAN-admin-shows-rulebooks.md) (built, the design
  reference), [scoring rules as data](PLAN-scoring-rules-as-data.md), [season rule changes](PLAN-season-rule-changes.md),
  [stage 3 format proposals](PLAN-stage-3-format-proposals.md), [AI-generated show formats](PLAN-ai-generated-show-formats.md),
  [format review gap filling](PLAN-format-review-gap-filling.md),
  [episode research compiled cache](PLAN-episode-research-compiled-cache.md).
- **By the GPT plan's track L:** [sports live](PLAN-sports-live.md).

---

## Working references

Current, and worth reading for their area:
- **Product and design:** `README.md` (the map of the code), `PRODUCT.md`, `DESIGN.md`,
  [ARCHETYPES.md](ARCHETYPES.md), [APP-REVIEW-DESIGN-BRIEF.md](APP-REVIEW-DESIGN-BRIEF.md),
  [DESIGN-PROCESS.md](DESIGN-PROCESS.md), [DESIGN-ROUND-PACKET.md](DESIGN-ROUND-PACKET.md).
- **Hosting:** [HOSTING.md](HOSTING.md) (behind for 2026-11-16 to 11-19: BACKLOG 154).
- **Games and the engine:** [ENGINE-CAPABILITIES.md](ENGINE-CAPABILITIES.md) (generated), [GAME-PIECES.md](GAME-PIECES.md),
  [CORE-GAME-CATALOG.md](CORE-GAME-CATALOG.md) (stale until regenerated: BACKLOG 151).
- **Tools:** [UI-ATLAS.md](UI-ATLAS.md), [GAMEPLAY-EXPLORER.md](GAMEPLAY-EXPLORER.md),
  [GAMEPLAY-COVERAGE.md](GAMEPLAY-COVERAGE.md), [GAME-PAGE-SITUATIONS.md](GAME-PAGE-SITUATIONS.md),
  [PARALLEL-SESSIONS.md](PARALLEL-SESSIONS.md), [VISUAL-ASSETS.md](VISUAL-ASSETS.md), [NANO-BANANA.md](NANO-BANANA.md).
- **Research:** [SHOW-SOURCES.md](SHOW-SOURCES.md) (a show's own sources: how to find, judge, build and score them; Survivor's),
  [PLAN-bot-research.md](PLAN-bot-research.md) (how the bot's research works),
  [PLAYTEST-REPORT.md](PLAYTEST-REPORT.md), [RESEARCH-show-art-and-cast-photos.md](RESEARCH-show-art-and-cast-photos.md),
  [RESEARCH-traitors-events.md](RESEARCH-traitors-events.md),
  [RESEARCH-traitors-scoring-values.md](RESEARCH-traitors-scoring-values.md),
  [RESEARCH-scoring-values.md](RESEARCH-scoring-values.md), [STUDY-added-moments.md](STUDY-added-moments.md),
  [STUDY-format-changes.md](STUDY-format-changes.md).

## History (superseded references)

[GAMEPLAY-BENCH.md](GAMEPLAY-BENCH.md) (the v1 pilot, kept for sports recipes),
[OWN-PACE-UI-INVENTORY.md](OWN-PACE-UI-INVENTORY.md), [ADDING-A-SHOW-FORMAT.md](ADDING-A-SHOW-FORMAT.md),
[PROMPT-stat-research.md](PROMPT-stat-research.md), [LAYOUT-MAP.md](LAYOUT-MAP.md),
[RESEARCH-extractable-stats.md](RESEARCH-extractable-stats.md), [custom-gpt.md](custom-gpt.md), and the review folders
[show-soul-review/](show-soul-review/), [own-pace-review/](own-pace-review/), [show-overview-review/](show-overview-review/)
and [cast-props/](cast-props/), which the design round and the own-pace work absorbed.

[archive/](archive/) holds the trackers this cleanup replaced, word for word: the old backlog (with a table of what happened
to each closed number), the old handoff's build log, the roadmap of 2026-10, UX-IDEAS, and the explorer's resume prompt.

---

## Keeping this page true

- **A new plan:** `docs/PLAN-<name>.md` with a dated Status line at its top, and a row here.
- **A plan finishes:** change its Status line to Done with the commit, move its row to Done, and carry any live leftovers to
  BACKLOG.md with new numbers.
- **The order changes:** edit "The order of the big work" above, and the "Next" list in HANDOFF.md.
