# Your settings (piece 5): Impeccable's shape, 2026-12-19

On [settings-intent.md](settings-intent.md) (the structure) and [settings-pfd.md](settings-pfd.md) (the first view, R1 to R19).
Operate mode, inside Prime Time (DESIGN.md); no settings surface brief. No interview in the session loop, so the assumptions are
marked and the user's calls are listed under Open.

**Job and audience.** Anyone on the app, mostly on a phone, with one worry in their own words ("it spoils me", "the chat buzzes",
"make it lighter"). Success is seeing the answer in place and changing it with one tap: the page is a column of live controls, not a
table of contents.

**The thesis.** One page, the controls themselves, in the order people worry: You, Notifications, Spoilers, Appearance, Your couch,
the Your shows door, Watch along, Account, Help, Sign out. A group is a 19px italic caps heading (the sub-section voice, never the
bar title's size, no chevron) over one connected panel (Night Panel, 4px corners, hairlines between rows, no shadow). Every row in
a panel is one of three forms, and only these: a **switch** (on/off, applied at once), a **choice** (two or three side by side, or
three stacked when a name is long: Couch chat), a **door** (a row with a right chevron). An override (a show or a couch set its own
way) is a door indented inside the panel of the control it overrides, its name and state, no switch.

**The marks.**
- The plate is the page's one yellow, and only while nothing reaches you. Its kicker goes (no eyebrow over a heading): the state in
  three words ("Off on this phone", "Blocked on this phone"), the step on an iPhone in six ("Needs the app on your Home Screen"),
  then the yellow button that works on this phone (Turn on notifications, or Show me how) and Not now at 44px (R10, R12a).
- A switch reads on by two cues and is never a white block: on, the knob at the right in the ink on a track of the ink at 34%; off,
  the knob at the left in muted on Night Raised with the Control Edge ring. A column of five on switches reads as a column of
  knobs, not a white bar (PFD's watch-for).
- A choice is the `chosen` lift (the ink at 14% with its 2px rule along the top) and its label in the ink; the others muted at
  4.5:1. Segmented (controls.tsx) moves to it, so the Install sheet's panel loses its white block too; ui/parts.tsx's Chip moves to
  it, so Report a problem's "Something's wrong" does (and every other Chip: BACKLOG 550).
- The You row: the face at 52px, the only face 40px or more (R2); the name in its own letters (the sign-in, never upcased: R4) in
  Archivo bold at 22px; Edit as a quiet text button at 44px, not an outlined box. Couch faces, show art and team marks at 24px or less.
- Nothing red at rest: Sign out is a quiet row; its ask's Sign out button is the red one.

**Sequence and moments.** Turn on notifications draws On this phone, on, in the plate's place, and the kinds and Couch chat unfold
under it, nothing above moving (R17); Not now leaves On this phone, off, in the same place. Straight away, Live and Sign out open their
ask under the control, the tapped control keeping its y (R18): two equal buttons, the keeping one first, neither yellow. A link
(`?page=` or `?open=`) paints with its group's heading under the bar, the page's foot given room so Account and Help can get there
(R11). Every change says itself in a toast with Undo, which sits at the foot, clear of what it confirms.

**States and ranges.**
- Notifications: nothing reaches you (the plate), the plate's iPhone and blocked forms, said Not now (On this phone off), on here,
  on another phone only (On this phone off with "{Pixel 7} gets them", the kinds live in their own panel under a gap: R13), a browser
  that can't (a line, no control).
- Held games: none, one or two, many (two rows then "{12} more held", opening the rest in place: R15).
- Overrides: none (no rows), a few (each under its control: R14a, a tinkerer's page grows).
- Couches: none (one door, Start a couch or join one, no switch), one, several.
- Loading: the page waits whole (ui/loaded.tsx), this phone's state included, so the kinds never draw and go (R4).

**Interaction and layout.** 390 first: 16px gutters, rows 52 to 56px, every target 44px, text 13px or more. Headings 28px above,
8px below. No row carries a second line in a first view but Results' ("Spoiler-free until you've watched"), On this phone's other
phone and Your couch's outcome (R1); further down, a door may say its value (Your shows' names, Your phones' count).

**Constraints and boundaries.** Front end only; profile, home, phones and this phone's state already answer everything. Forgot it?
uses the account's own email where it has one (Better Auth's reset email), else asks the site admin through Report a problem's route:
no new read. Couch chat keeps its approved name, Skip possible spoilers, so its three choices stack. The couch's sheet, a show's own
settings page and its notify sheet stay as they are (their own pieces). Studio keeps working through the tokens.

**Open (the user's).** Hiding the notification kinds until a phone gets them reverses Round 1's "drawn off, Chosen" (the newer rule:
nothing reads as on and off at once). The name your couch sees stays your sign-in name (a free name would change every seat).
