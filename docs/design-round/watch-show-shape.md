# The show watch along in Prime Time: the shape brief (Impeccable, session 11)

From [the spec](watch-show-intent.md) and [the first-view requirements](watch-show-pfd.md). Mode: **Operate** (a task done in a glance,
on a couch, in the dark). Inside the committed world (DESIGN.md, Prime Time): no new world, no new tokens. Shape's interview had no one to
answer it in the session loop; its assumptions are marked.

- **Job and audience:** anyone on the couch at the moment an episode starts (players and watchers), the remote in the other hand. Success:
  in step with the TV in one tap, then eyes up; at the end, where you stand in one look.
- **Focal moment: the start as the show's own title card.** The show's key art fills the top half in full colour (no 40% dimming), washed
  to the ground at its foot; on the art, the title card the game page already uses (the show and season as an 11 px kicker, **EPISODE 6**
  in 48 px italic black caps) and the state as a caption tag cut on the slant: quiet for Airs and Aired, Live Red with its dot for On air,
  quiet for You left at. Under the art, on the ground: one line of who's on it (faces and names; gone when nobody), the one yellow way in
  whose words say its outcome, quieter ways by outcome, then **Locks when you start** as one connected panel (each game by its own name,
  your picks as 32 px cast photos with their tribe's edge, Change as a small action), then the ads question as a connected pair with the
  chosen lift, then Already watching? as a quiet text button. Back in and Together wear the same title card; their choices keep their
  approved order, squared to 3-4 px.
- **Watching: the same split, in Prime Time.** The head gets the show's colour as a field from its leading edge (colourField, the compact
  bars' way) and the show's name as a kicker over EPISODE 6; the playhead and your pins are white; couch lines in the chat (shared
  live-chat.tsx, so the sports view's too) sit on the panel with a 3 px edge and the name in the person's colour, never the chyron tint.
- **Score it, typed (B):** the pill opens a panel pinned over the bar: the box at its foot ("What happened?", focused, the keyboard up),
  the time it'll save at as a quiet tag, Close; above the box the stage chips while it's empty, and read-back cards once it reads
  something. A card: faces (32 px, tribe edge, first names) or a tribe's colour and name, the moment in 18 px condensed caps in the
  show's words, a small line (the time, or "Not in your games"), and one button: yellow Score it (sure), plain Note it (not tracked);
  unsure swaps the button for two or three equal choices on the panel. While the panel is up the pill is under it, so the card's yellow is
  the screen's one. Motion: the card rises 8 px with a fade (200 ms), a saved card hands off to the landed toast.
- **The end:** the art behind its head (the game page's Backdrop), kicker "ZT SURVIVOR 51 · EPISODE 6", **YOUR NIGHT** (or How was
  Episode 6? for a watcher); each game a row on one connected panel (its mark, its name, your line, your place in the ink's `type-num` with
  "of 4" muted: never yellow); one quiet tag "Couch draft · final by noon"; one yellow (Reveal Episode 6, or Back to Tonight); How was it?
  optional; Keep watching quiet.
- **Ranges and states:** a show without art (the radial wash of its colour); a long show name (the kicker truncates, the title never);
  0-5 locked games, 0-6 picks each; nobody on it; 0-3 read-backs; a show with no rulebook (no Score it, the chat's filter at the left, as
  today). Reduced motion: no rise.
- **Assumptions (marked for the user):** B's box covers the chat box while Score it is open (one text box on screen, not two); Note it
  posts to the chat as a line of its own kind; Track it? waits for its own build; the read-back's parts aren't tappable yet (edit the
  words to fix a read).
