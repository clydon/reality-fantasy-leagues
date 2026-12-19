## Into a show behind Tune in: the load (Intent fortify, PFD solve, Impeccable harden and clarify; 2026-12-18)

The user's review of the Tonight first-view story (https://claude.ai/artifact/6r13YqnbPwXcD4z9kchkbD), their words: "people can follow
a show without having games so the 'Getting your games…' isnt always relevant. Also ideally the loading occurs when we tap on the show,
there's a tv-like animation already in place. If we can load behind that animation that'd be much better". The rule over it stays the
slow filmstrip's: **nothing in an earlier frame may vanish or change meaning later** (docs/DESIGN-PROCESS.md).

**The journey's one job:** from the tap on a show, the next thing you see that isn't the bumper is the show's page as it is for you,
whole. Nobody knows at the tap whether you play here, so nothing said while it loads may assume it.

### What was measured (the pace world, reads held 6 s; scratch log, 2026-12-18)

| When | What | Why it waited |
|---|---|---|
| 0.05 s | the show, your games, the episodes (one call) | started at the tap by the bumper (tune-in.tsx Warm) |
| 1.2 s | Backstage, Getting it ready, the chat's badge | the page mounts under the bumper once the scanline has passed |
| 4.0 s | the bumper folds, on its cap, onto the wait bar | CAP = 4 s |
| 6.2 s | your games and the episodes are in: the buttons; Tonight's sections mount | |
| 6.3 to 12.7 s | 11 more reads: votes, waivers, two bingo cards, the archive, the couch's games, stats, GIFs, trivia, calls, Home again | Tonight's sections mounted only once your games were in (BACKLOG 522) |

At production's 15 s a read, that is about 30 s from the tap to a whole page, half of it a second, wordless wait under the buttons.

### State inventory (from the tap)

"Known" = your games and the episodes are in. "Whole" = known, and every read Tonight's sections make is in (ui/loaded.tsx says so).

| State | What you see | What you can do | Recovery / progress |
|---|---|---|---|
| Tap to 1.5 s, any server | The bumper: the card's art blooms, the scanline, the lower third naming the show | Nothing (it's 1.5 s) | Always plays at least this long |
| 1.5 s on, whole | The bumper folds into the page, whole: buttons, timeline with every chip, Tonight's sections | Everything | — |
| 1.5 to 8 s, not whole yet | The bumper holds on its push-in; a bar in the show's colour runs along the plate | **A tap folds it now** (onto what's there: the page whole, or with its placeholder) | Folds the moment it's whole |
| 8 s, still not whole (today's production) | The bumper folds onto the page with what's in: the header, your mark, the timeline from data alone, the placeholder bar in the buttons' place, already with its words ("Loading what’s next…": it started counting when the page mounted, about 1 s after the tap) | Back, the gear, the menu, the mark's sheet, the timeline's sheet | Buttons and sections arrive together in the bar's place: once, whole |
| 20 s on from the mount, or a read failed | "Still loading what’s next · Try again" | Try again: the show's reads asked again, the clock restarts | Whole, or the same line |
| Tonight from another tab, or again with no bumper | Whole per visit to Tonight (the third review, 2026-12-18): the bumper's word that the page is whole (another tab, an earlier visit) never shows Tonight's buttons, start card and strip before its own sections | The placeholder | Appears once, as from the tap |
| Known, sections still reading past their 4 s | The page shows what's in (ui/loaded.tsx MAX_MS, every tab's rule); a section still reading keeps its own loading look | As the page | Those sections fill in place |
| A watcher (follows, no games) | The same frames; the words never mention games | The same | The same |
| Reduced motion | The bumper fades up, holds on the same rule and cap, crossfades | A tap folds it, as above | The same |
| Motion off (checks) / the hub doesn't have the show | No bumper: the page loads as a fresh load | As a fresh load | — |
| A fresh load (no bumper: a link, a reload) | The header, your mark, the timeline, the placeholder bar; Tonight's sections reading hidden from the first moment, beside your games | Back, gear, menu, sheets | Buttons and sections arrive once, whole |

### Edge cases

- **Time: the server is fast (the cards lane's goal, well under 2 s).** The bumper folds at 1.5 s onto the whole page every time; the cap
  never shows. It's the target, so the cap is for today only.
- **Time: the server never answers.** The cap folds at 8 s; the bar turns to Try again at 20 s (or at once on a failed read); Try again
  asks the show's reads again. Never a bumper that holds forever.
- **User: a tap during the hold.** Before 1.5 s nothing (the page isn't there yet, and the art is still blooming). From 1.5 s, a tap
  folds at once; the page shows whole or with its placeholder: it never shows a guess either way.
- **User: Back during the hold.** Not checked this round: the browser's Back while the bumper holds should leave it to fade when its
  fold finds no show header (tune-in.tsx's fold, unchanged); BACKLOG 534.
- **Content: a watcher with the couch's games on the show.** Tonight offers to join them once known; "Loading what’s next…" was true.
- **Order: your games back before the episodes, or the sections before either.** The page waits for all of them; order never shows.
- **Keys guessed before known.** A section reads with what the header knows (your mark from Home's cache); if your games say
  otherwise, it reads again, and the page waits for that too. A wrong guess costs a read, never a frame.

### First-view requirements (Perception-First Design, solve)

- **R1** The bumper hands over before about 10 s (attention holds on a wait with feedback about that long), and from 1.5 s a tap
  ends it: no full-screen wait without control.
- **R2** After the hold, later frames only add, in one wave, into space the placeholder held; the plate's bar never reads as "done"
  before the page is.
- **R3** The bumper folds onto the real header and your mark, never a skeleton; the placeholder stands exactly where the buttons will.
- **R4** The waiting words name what's loading in terms true for anyone (the show), everyday words, no product nouns.
- **R5** Stuck (about 20 s, or a read failed): said, with Try again; Back, your mark and the timeline reachable meanwhile.

**Decided:** the bumper holds at least 1.5 s and at most **8 s** (R1's 10 s, less the fold); a tap from 1.5 s folds it; it folds only
once the page is whole (your games, the episodes and Tonight's sections), else at the cap onto the header and the placeholder. The
plate's bar decelerates over the 8 s and fades with the fold. Words: the sweep alone to about 5 s, then **"Loading what’s next…"**; about
20 s or a failed read, **"Still loading what’s next · Try again"**. Rejected: "Tuning in…" (reads as starting a live watch along); "Loading the show…", first built, changed after the cold read (below).
**Why 8 s and not production's 15 to 20:** past about 10 s a full-screen animation with nothing to tap reads as stuck, and under it
there's no Back; the page with its placeholder has Back, your mark and the timeline. On today's server the placeholder still shows 5 to
12 s after the cap; the cards lane's work (well under 2 s) is what makes the bumper fold onto the whole page every time.

### Built (Impeccable harden and clarify), and what the check found

- **The load:** Tonight's sections mount at once, hidden (ui/loaded.tsx `hold`), so their reads go with the page's mount, about 1.3 s
  after the tap, beside your games' (one call), never after them; the strip's one read (an open vote) goes with them. The show bar's
  buttons, the strip and the couch's faces on the timeline wait for the page to be whole (tune-in.tsx `useWhole`), so it appears once.
  A wrapper's 4 s escape counts from when its hold lifts, and Tonight's wrapper shows nothing under the placeholder while it waits
  (never grey blocks). The start card, Seen it?, the up-next card and the strip (the show's frame, outside Tonight's wrapper) mount
  hidden from the first frame too, reading with what Home's cache says until your games say otherwise: a wrong guess costs a read
  (the pace world reads the watch along's card and an episode's calls it then doesn't show), never a frame. What's aired and the chat's
  badge (who's revealed the episode after your mark) start with Tonight's, from Home's read. Measured with reads held 6 s: every read
  Tonight shows starts within 1.4 s of the tap on both worlds, and the page is whole at 7.8 s (the night world was 12.4 s, a second
  wave once the card knew its episode); held 15 s, about 16.5 s from the tap (it was about 30 s); held 3 s, the bumper folds straight
  onto the whole page.
- **The hold:** 1.5 s to 8 s; a tap from 1.5 s folds it; the plate's foot a faint line of the show's colour with a light sweeping
  along it (a timer that filled up claimed progress it couldn't know: Impeccable clarify, "never invent progress").
- **The timeline (BACKLOG 529, side by side):** the place after your episode is kept beside your chip before Tonight's card is known
  (ruler-chips.ts keptRoom), so at 30 episodes on 390 yours, the card's and the next airing's stand side by side, all numbered, and
  nothing moves when the card's chip comes. An own-pace Reveal has no card chip, so its kept place is a plain number.
- **The cold read** (a fresh agent, the after frames only): the bumper's hold read as a finished title card, "nothing telling me it's
  loading" (the sweep was white on the white plate: now the show's colour, fixed in the batch); "Loading the show…" read oddly with the
  show's name on screen, "what is still loading?" (now "Loading what’s next…", in the batch); the timeline dropping and the mark's line
  moving when the page comes whole (older than this round: BACKLOG 532, fixed below); Watch along twice, "6 behind", "Reveal" (the words round);
  the outline meaning both "your next" and "next to air" (the side-by-side call: listed for the user).

### BACKLOG 532: the header holds still (Impeccable harden, 2026-12-18 night)

The user's "fix 532": nothing in an earlier frame may move later. Measured from the tap (pace world, reads held 15 s): at whole the mark
rose 10 px (a second line, "Ep 4 to 9 are out", centred with it in its 44 px box), the track dropped 44 px (the couch's faces stacking
three high) and the timeline's foot 69 px (with Where everyone is). What's known at the first frame decides each place:

- **The mark's second line** can't be known before your games (a start card takes what's next), so its line is always held: the mark
  stands where it will with two lines, and a single line leaves the second empty. The chevron now sits level with the mark too.
- **The couch's room** comes from the couch as it's known then: the show's read, else Home's (its members' shared marks, the same rule,
  show-space.tsx couchPeople, which the read-only couch line already used): the tallest column of faces at one mark (watching along only
  splits a column) and, on a couch with others, Where everyone is's row. Who plays without sharing isn't in Home's read, so the row's
  place is held on any couch and its words come with the faces; a couch where nobody else shares keeps it empty rather than a door to a
  sheet with only you. The room is never given back in a visit.
- **The faces** still come with the whole page (the user's review: it appears once), walking in from the start by transform alone
  (new.css nd-face-walk), so nothing around them moves.

Proof: check-flashes.js records the mark line, the track and the foot by layout every frame and fails a move; from the tap on the pace,
watcher and night worlds each stands in one place, the pace page's layout shift 0.052 to 0.000 (the others' 0.03 is main's own top, the
wait bar's place handed to the card, which starts where it was). A fresh load, check-tune-in.js and check-tonight-ruler.js pass. The
story's section F.
