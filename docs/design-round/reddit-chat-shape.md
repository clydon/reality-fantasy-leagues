# The watch along's Reddit chat: history, spoiler tags, hidden names (shape, 2026-12-20)

Lane R. The user's four asks of 2026-12-20 ("find reddit threads better … previous comments to show up from my starting time … if
reddit spoiler tags are used we can blur it … a setting to blur player names and tap to reveal"). The finder is server work (see
`scripts/dev-test/reddit-finder-check.ts`); this brief covers the three chat changes. Run unattended: no interview was possible, so
the assumptions are marked **(assumed)** for the user's review.

## Intent (structure)

- **Job:** someone opens the watch along part-way into an episode (own pace, or live and behind) and wants the room they'd have been
  in: the thread's talk up to where they are, then more as they watch. Watchers and players alike (memory: watchers and players).
- **Success:** the chat is never empty when the thread has comments before your mark; scrolling up reaches the thread's first comment;
  nothing past your mark ever shows (a comment still waits its minute: REDDIT_DELAY).
- **Spoiler tags and names** are both "covered until you say": one tap shows that one cover, nothing else changes, and nothing is
  explained in words (memory: grandma-clear actions: if it needs a sentence, redesign it).

## PFD (what's noticed first, load)

- **First view on opening:** the newest comment sits by the chat bar, as in any chat (iMessage, Reddit's own live threads): no
  banner, no count, no "loaded 214 comments". The history is just the chat having been there. **(assumed)** that's what "show up from
  my starting time" means, not a separate "catch up" view.
- **Pace holds:** the history is what your pace would have shown: Top 5 a minute (the default) gives five a minute back to the start;
  All gives every comment (the newest 1,500 at most, a phone's limit). Same rule forward and back, so scrolling up never reads
  differently from watching. **(assumed)**
- **A cover reads as a cover, not loading:** the spoiler shield's held hatch (still diagonal stripes), the word's own width so the
  line keeps its shape, never a blur or shimmer (a shimmer reads as loading: globals.css held-hatch). One look for both kinds: a
  spoiler tag and a hidden name are the same promise. **(assumed)** a hidden name doesn't need its own look; the context ("… got
  ▒▒▒▒▒ out") already says it's a name.
- **Uncovered stays marked:** a shown cover keeps a faint secondary fill, so you can see what was covered after the tap.

## Impeccable (craft)

- **Opening, still reading:** a busy thread watched days later is read in order from Reddit (500, then 100 a request). The top 500
  by votes come first (one ask), so the chat opens full and fills in behind. While the rest is read, one quiet muted line heads the
  chat: "Earlier comments coming in" (type-small, muted, no spinner). It goes when they're in. **(assumed)**
- **The thread's start:** the first line of the history is a quiet note at the thread's own first comment: "r/TheTraitors ·
  thread opens" style is NOT added: the chat's top is simply its first comment (no explaining line). **(decided: fewer words)**
- **Covers:** inline `button`, held-hatch, radius 2px, the word's width (text kept transparent, never readable underneath, not
  selectable); tap target grown with an invisible inset so a short name is still 24px+ tall to the finger; `aria-label` "Spoiler,
  tap to show" / "Name hidden, tap to show"; Enter and Space work. A tap shows that cover only.
- **The setting:** Settings › Watch along, beside the swearing switch: **"Hide names in Reddit comments"**, its line "Cast and
  players · tap one to see it". Off by default. Toast on change: "Names hidden in Reddit comments" / "Names shown in Reddit
  comments", with Undo (the swearing switch's pattern). **(assumed)** "names", not "player names": on a show they're the cast (each
  show's own word), in sports the players; the line says both.
- **Which names:** the season's cast (still in and gone), each by full name, first name, surname, a nickname in quotes or brackets,
  a possessive ("Kirby's"), and a near miss of one letter for names of five letters or more (a common misspelling: "Kirbie" isn't
  one, "Kriby" is); a name that is also an everyday word (Will, Grace, Hunter) only when capitalized. Sports: each player in the game
  by surname (and full name), the same rules.
- **Named styles:** no new hand-typed sizes; the cover inherits the comment's size.

## States

Empty (no thread / no comments before your mark: as today), filling (the muted line), filled, a jump (the history for the new mark
replaces the old), Reddit off (nothing), live (history up to now less the minute), together (the session's clock).
