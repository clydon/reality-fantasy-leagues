# Busy buttons: the shape (2026-12-21, the redesign lane)

The user, 2026-12-20, 10:05 PM: "an action button should indicate that it's been pressed and we are in a "loading" state,
additionally more button taps are blocked while we have submitted. This prevents double taps, or navigation that could confuse the
user that their primary action did not take place." It extends human-guards (a ref guard, a tap answers at once) and Reveal's wait
(l1-release-shape.md part 2: motion on the pressed control, everything else blocked, no blank frame, a failure unlocks).

No human was at the keyboard for the shape's questions; the assumptions below are marked and the story shows them.

## Intent: which actions, and what "settled" means

- **A waited write** is a tap whose result the person waits to see: a sheet's Save or Place it, Lock in, Reveal, Join, Create, a
  claim, a Settings save, a desk action. It takes the busy control. **Settled** = the server answered and the next state is drawn:
  the sheet closed with the new answer in its row, the next screen up, or the error said. Never "the request went out".
- **A one-tap pick** (a row's Yes/No, a face, a square, a chip that toggles) is optimistic: it shows at once, saves behind, has Undo,
  and keeps a ref guard. It never waits on a spinner and never locks the page (the user's rule: a tap answers at once).
- **Navigation alone** (a link, a tab) isn't a write and takes nothing. A link that writes before it goes (BtnLink with an action)
  is a waited write.
- **The lock is the page's, not the button's:** while a waited write is in flight every other action, link, tab, Back and a
  sheet's close does nothing, so a second intent can't race the first ("did my Save go through?" never meets a new screen).
  Scrolling stays free: reading while you wait is fine.

## PFD: what's noticed while waiting

- **The locus is the pressed button** (the finger and the eye are both on it). Motion there is the one signal that the app is
  alive (pre-attentive motion); a page-wide dim or overlay would pull the eye away and read as an error or a modal.
- **The button keeps its colour and its words.** Greying it (the disabled look) reads as "refused"; swapping its words changes its
  width and moves the eye. The label holds its width; the yellow stays yellow.
- **A grace of 150 ms** before the motion: a fast write shows only the press, no flash of a loading state (a flash reads as a
  glitch). The press itself shows at once (scale and a slight dim held until it settles).
- **A blocked tap answers:** a tap elsewhere during the wait would otherwise be "nothing happens", the user's bugbear. It pings the
  busy button (a ring out from it), pointing the eye back at what's being waited on. No toast, no words: the ring says "still on it".
- **Success says itself through the next state** (the row's new answer, the next screen, the existing toast). No extra tick on the
  button: the button is usually gone by then.
- **Failure is said in words** in the app's toast (the server's own words when it has them, "Didn't go through · Try again"
  otherwise), the button back as it was, the sheet still open with what you chose.
- **A wait that never ends** unlocks at 20 seconds and says so: "No answer yet · check your connection. It may still have saved."

## Impeccable: the look (Prime Time)

- Reveal's sweep (new.css `.nd-sweep`): a band of light crossing the button, now the app's one wait look, on every tone (the must
  yellow, the ink, the outline). Its period tightens to 1.2 s on a button (Reveal's stays 1.6 s in its ask).
- Pressed at once: `scale(0.98)` held (the press that `.nd-press:active` already shows, kept while busy), `brightness(0.94)`.
- Reduced motion: no band; the label's trailing dots (…) show instead, static.
- The blocked-tap ring: a 2 px outline in the foreground at 50%, out 8 px and gone in 420 ms (reduced motion: a single opacity
  blink of the label).
- `aria-busy` on the button, `aria-disabled` while busy (focus stays on it, so a screen reader hears the change), and the page's
  lock sets nothing visible.

## The parts (src/new/ui/busy.ts, parts.tsx)

- `useAction()` → `{ state: "idle" | "pressed" | "busy", run(fn, opts) }`: the ref guard, the page lock, the grace, the timeout,
  the toast on failure. `run` resolves true on success, false on failure, a refused second tap, or a page already locked.
- `Btn action={async () => …}` (and `busyLabel`, `lock={false}` for a write that shouldn't hold the page): the control.
  `BtnLink action` writes, then goes.
- `BusyBand` for a raw `<button>` row that writes and waits (a row's action): the same band and ring.
- `PageLock` mounted once in the new design's layout: captures taps, Enter/Space/Escape and Back while locked (Back: its popstate
  stopped ahead of Next's and the entry stepped forward again, as phone-back.tsx does for its floor).
