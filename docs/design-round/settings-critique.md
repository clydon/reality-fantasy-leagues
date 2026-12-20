# Your settings (piece 5): Impeccable's critique, 2026-12-19

Method: dual-agent (A: a design review of the frames, code and brief · B: the detector plus a static check of DESIGN.md's rules).
Today's page `.ui-atlas/stories/settings-before/`, the built one `settings-after/` (u-alex, u-casey), 390 x 844. No browser overlay:
no server runs this worktree (:3013 is the main checkout's, and it returns 500). The code has moved since the shots: `account.tsx` now
says "Switch to the older design · Bingo and Weekly Calls aren't in it". Re-shoot before the story.

**Scores: today's 18/40 (Poor), the built page's 29/40 (Good).** None of the findings is P0. Four are P1.

| # | Heuristic | Today | Built | What holds the built page back |
|---|---|---|---|---|
| 1 | Status | 2 | 3 | "A device gets them" (16); Couch chat's stack reads as a set value |
| 2 | Real world | 2 | 3 | The Straight away ask says "Who went home…" (Survivor only) and "Games at your own pace" |
| 3 | Control | 2 | 3 | Undo or an ask covers almost everything, but the classic/older design leaves on one tap |
| 4 | Consistency | 2 | 3 | Couch chat is a fourth form; the ask's two buttons are 52 and 44 px; pushed pages' headings are upright |
| 5 | Error prevention | 1 | 3 | Straight away, Live, Sign out and Remove picture ask first; the design switch doesn't |
| 6 | Recognition | 2 | 3 | Your shows (the only way to mute or hide a show) sits under YOUR COUCHES |
| 7 | Efficiency | 2 | 3 | One scroll instead of seven pages (2.1 to 2.5 screens); a show's own settings sit two levels down |
| 8 | Minimal | 1 | 3 | 57 words in the first view (98 today), one yellow; the ask's bone slab and the plate's two caps lines remain |
| 9 | Recovery | 2 | 3 | "Forgot it?" now exists; errors are plain |
| 10 | Help | 2 | 2 | Results vs Episode results, Not now, Same as phone: three questions the page leaves unanswered |

**Specificity.** A grouped list is the right shape for settings and is generic by nature. The page is authored where it counts:
- Spoilers comes second, preset to After you've watched.
- The sharing line names a person ("Casey sees you've watched Ep 5 of ZT Survivor 51").
- The plate says the state in three words.
- Prime Time's italic caps and the lift with its white rule.

**Detector:** 0 findings on `src/new/settings` and `ui/parts.tsx` (exit 0, also with `--no-config`). It doesn't work out Tailwind heights or check DESIGN.md's colour rules, so B's static pass below did that.

**What the build fixed:**
- Spoilers is in the first view with zero taps.
- The notification kinds are no longer drawn as on and off at once.
- The name shows as typed.
- Sign out is quiet and asks first, and so does Live.
- The fold, the "Recommended" tags, the footers and the white blocks are gone.
- The forgot-password dead end is gone.
- Words: 57 in Alex's first view (98 today), 59 in Casey's (94 today).

## Priority issues (built page)
1. **[P1] Couch chat reads as a door with a value (16).** A muted "Every message" sits right under "Couch chat", styled like a row's second line, so it reads as the current setting. The chosen "Skip possible spoilers" is a full-bleed lift. *Fix:* draw it the way Episode results is drawn: "Couch chat" over an inset track (`bg-secondary p-[3px]`), three 44 px options with hairlines between them, the chosen lift inset like Segmented's. Or see choice 1.
2. **[P1] "On this phone" off over three on switches (16).** The PFD's watch-for, in its new home. The gap between the two panels is 8 px, the same as any panel gap, and "A device gets them" doesn't say which device. *Fix:*
   - Name the phone from its user agent ("Your Pixel 7 gets them"), or fall back to "Your other phone gets them".
   - Give the kinds' panel a 24 px gap, not 8.
   - Apply the same fix to Your phones' "A device" row.
3. **[P1] The asks lose sight and focus (13-15).**
   - Sign out's buttons open cut off at the 844 foot. Fix: `scrollIntoView({block:"nearest"})` when it opens.
   - Focus stays behind: tapping Straight away is silent to a screen reader, and Sign out unmounts the focused button. Fix: focus the ask's title (`tabIndex=-1`), and return focus to the control on close.
   - The two buttons are unequal: Btn's `h-[52px]` beats the passed `h-11` (`parts.tsx:28`, `controls.tsx:383`), so Keep renders 52 x 177 and Go 44 x 145. Fix: one height for both, with `basis-0 min-w-0` on each.
4. **[P1] Switch to the older design leaves on one tap (`account.tsx:79-94`).** A thumb slip changes the whole app. *Fix:* an Ask in place. The question: "Switch to the older design?" The line: "Bingo and Weekly Calls aren't in it." The buttons: "Stay here" / "Switch". The row becomes its title only.
5. **[P2] Targets under 44 px.**

   | Target | Size now | Fix |
   |---|---|---|
   | Toast Undo (`toast.tsx:110`) | 28 px | 44 px hit area |
   | Remove it (`sheets.tsx:158`) | 36 px | `h-11` |
   | Report's chips (`parts.tsx:109`) | 36 px, two separate tiles | one Segmented at 44 px (also fixes the connected-panel rule) |
   | Every sheet's Close and Back (`ui/sheet.tsx`) | 40 px | `size-11` |

   Also: Not now sits only 4 px (`gap-1`) from the yellow button. Make the gap 12 px.
6. **[P2] Words that need a sentence.**
   - The kind "Results" needs "Spoiler-free until you've watched" under it to tell it apart from Episode results. Fix: rename it "Results are in", an event like "Reminders before your moves lock", and drop the line.
   - The Straight away ask runs to 99 words in view. Fix: make its line one sentence, "Each episode's results show as soon as they're known."
7. **[P2] Your shows hides under YOUR COUCHES.** Nearness says it's a couch thing. *Fix:* a heading "Your shows" over the door, the door titled by the names ("ZT Survivor 51 · Below Deck 13 · NFL 2026…"). That keeps R16's worry away (the heading and the row no longer repeat each other). See choice 4.
8. **[P2] A show's settings page draws an on switch as a white bar** (`show-page.tsx:55`, IconSwitch `bg-foreground` track), reached by the Your shows door. *Fix:* use controls.tsx's Switch.
9. **[P3] Polish.**
   - The plate's 24 px "OFF ON THIS PHONE" outranks its 19 px "NOTIFICATIONS" heading: two caps lines. Set it at row size, 17 px bold, sentence case.
   - PageSection (h4) renders upright on pushed pages ("SIGNED IN", "SPORTS"). Make it an h2 so it's italic like the page's headings.
   - "Sign out everywhere else" looks like a device name. Make it a Door with the sign-out icon.
   - Casey's sharing line leaves "51" alone on its last line. Add `text-wrap: pretty`.
   - Replace `text-[#121018]` (`sheets.tsx:25`, `:216`) with the chyron-ink token.
   - Same as phone, seen on a computer: "Same as this device".

## DESIGN.md rules
- **Pass:**
  - One yellow: only the plate's button (`notify.tsx:153`), and only while nothing reaches you.
  - No red at rest: only the Sign out ask's Go is red.
  - No chosen state is a white block: Segmented, StackChoice, Chip and Switch all use the lift, with a white knob only.
  - No dashes, no emoji.
- **Breaks:**
  - Targets under 44 px: P2 above.
  - Report's two separate chips: the connected-panel rule.
  - A white-bar switch on a show's page: P2 above.
  - Couch chat's options read as a title and its value: a control that looks like a heading's line.
  - Words over words: "NOTIFICATIONS" over "OFF ON THIS PHONE", "Switch to the older design" over its line, "Report a problem" over "Or send an idea".
  - Borderline: the ask's Keep is a bone Btn ink, the brightest slab on screen. DESIGN.md allows ink buttons; R18 asked for two equal ones (choice 2).

## Persona red flags
- **Jordan (literal):**
  - "Couch chat: Every message?"
  - "Which device?"
  - Results and Episode results look like the same thing.
  - To mute Survivor there's no Shows heading to find.
  - "Classic design" and "Weekly Calls" mean nothing to a newcomer.
  - "Who went home" means nothing on Below Deck.
- **Casey (one thumb):**
  - The design switch fires on a mis-tap.
  - Sign out's buttons sit off screen.
  - A 28 px Undo for 5 s.
  - Light/Dark flips the page on a stray tap (Undo covers it).
- **Sam (screen reader):**
  - The asks are unannounced.
  - The Segmented options aren't one arrow-key group.
  - `truncate` clips "After you've watched" and "Same as phone" at large text.
  - The plate's title is a `<b>`, not a heading.
  - The You row reads "zt_nd_alex Edit".

## The user's choices
1. **Couch chat:**
   - Keep the approved "Skip possible spoilers": three stacked options, fixed with the inset track (issue 1).
   - Or rename it so three sit side by side like every other choice ("Every message · No spoilers · Never").
2. **The ask's buttons:**
   - Weighted (bone Keep first): steers a hurried thumb to safety, but it's the loudest thing on screen.
   - Equal (R18): calmer and neutral, but gives no cue.
3. **The notification kinds:**
   - Hidden until a phone gets them (as built): no contradiction, but nobody can set them ahead.
   - Shown read-only off (Round 1): can be set ahead, but on and off show at once again.
4. **Your shows:**
   - A heading of its own: findable.
   - Headless under Your couches (R16 as built): one less heading, but it reads as a couch row.

Not yet shot (story gaps): held games, On this phone on, on no couch, the iPhone and blocked plates, a phone user agent (the walk shows "Install the app", the computer's wording).
Questions skipped: run as the design round's check step (no user in the loop); the choices above go to the user.
