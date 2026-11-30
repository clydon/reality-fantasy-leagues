# Admin, Round 1: the mock-ups' brief (Impeccable `shape`)

> **Status (2026-11-22): Round 1, step 3.** On Intent's structure ([admin-r1-spec.md](admin-r1-spec.md)) and PFD's first views
> ([admin-r1-first-view.md](admin-r1-first-view.md)). The discovery interview is answered from the spec, the audit and the user's
> brief: the user confirms at the screenshot story (docs/DESIGN-PROCESS.md), not mid-round. Assumptions are marked.

1. **Job and audience.** An Operate surface for one person, the site's owner, on a phone (often on an episode night, often before
   watching). Most visits ask "does anything need me?"; then a decision in a tap or two; sometimes setting up a season or looking
   someone up.
2. **Outcome and proof.** From the frames, the owner can see: the check-in answered in two lines; a split decided on its episode
   with neither answer favoured; the bot's health and the big fixes (Settle again, the catch-up) with their reach shown first; every
   section one tap from home; and admin unmistakable beside the maker's Manage this game. The proof is one made-up world across
   every frame.
3. **Direction.**
   - **Visual authority: DESIGN.md's Lower Third, on Night,** unchanged: Archivo's condensed caps for names, headings and numbers;
     flat sections, hairline rows, white caption plates only for single moments; one yellow, on the one thing to act on.
   - **The signature move: the clapper band.** Diagonal bone stripes on Night Rail along the top edge of every admin header, and of
     every bar admin lays over the app (Preview as a player, Sign in as, the admin bar over Manage this game), with a clapperboard
     icon beside the word ADMIN. It's the production side of television (behind the camera, never on air), it costs no new hue,
     and nothing in the player app or the maker's tools carries it.
   - **Admin's frame:** full pages under a Night Rail header (Back named for where it goes on the left, ADMIN with the mark in the
     middle, Close on the right), never sheets over a show; sheets only for edits and holds.
   - **Implementation:** none. A standalone mock (`.impeccable/mocks/admin-r1/`), one frame per `?f=`, rendered at 390 × 844; the
     bars and the hub's dot are injected into real renders of today's app.
4. **Scope.** About thirty frames: Admin home in three states and Search; the six sections; the episode deciding a split (hidden,
   shown, decided); the Research bot with Settle again and the catch-up's release; a season setting up and one on air; a game
   (and archived); a person; a couch and Make someone else the owner; a report; the rulebook library and a rulebook; Site settings,
   Change history and Site switches; Preview as a player (its sheet and its bar); the push and the hub's dot; admin beside Manage
   this game, and the admin bar over it.
   **Anti-goals:** a dashboard of counts; cards as the page's structure; a second yellow; red for anything but the bot down and
   deleting; engine words; any word or look shared with the maker's tools; monospace except for real codes (join codes, scripts,
   switch keys).
5. **States and ranges.** One made-up world, the zt fixture's: **ZT Survivor 51** (Episode 10 aired Wed Nov 25, 8 PM; 13
   episodes; finale Dec 16), **ZT Traitors 5**, **ZT Below Deck 13** setting up, **ZT The Floor 2** (a player's rulebook to review).
   Couches **ZT Survivor 51** (alex, riley, jordan, sam) and **ZT Extra** (alex, casey); games **Lineup League**, **Pool Party**,
   **Couch Cup** and **Extra Pool** (nobody runs it). Sign-ups **zt_new_one** and **zt_new_two**; one report from jordan.
   - *Assumed:* the split is how Marisol left Episode 10 (Who went home at 9:40 PM said Quit; Full results at 10:45 PM said Voted
     out; the bot's second look at 11:45 PM couldn't tell). The cast's names are made up, so nothing touches the real Survivor 51,
     whose Episode 10 hasn't aired.
   - *Assumed:* site totals are small, like the real site's (31 people, 9 couches, 14 games).
   - Ranges carried: up to five rows before "All 7"; a 13-episode season (the 30-episode case uses the same four episode rows).
6. **Interaction and layout.**
   - The home's heading is the answer and the largest type; the search field above it stays quiet.
   - Rows are 64–76 px: an icon box, what, why now, one named action; the most urgent row's action is the one yellow.
   - The bot down is a single moment, so it's a caption plate with a red DOWN tag, and nothing else on that screen is yellow or red.
   - The split is the episode's plate (a yellow SPLIT tag); its two answers are equal outlined boxes side by side; the quieter
     choices are text buttons.
   - Changes apply with a toast (a white plate, a teal tag, Undo). Big fixes and deletes hold: a neutral outline that fills as it's
     held (red for a delete), naming its reach.
   - Every page ends with its one Delete, named.
7. **Constraints and open decisions.** 44 px targets, 16 px fields, 48 px rows (DESIGN.md). Night only (the new design's ground).
   The two choices the spec leaves to the user (six sections or seven; how admin changes a game's settings) are drawn as
   recommended and named in the story.
