// The first-time tour's steps (docs/PLAN-first-time-tour.md version 3, the user's own outline, 2026-11-01): welcome (what the app is,
// its three ideas), what needs you up top, then down Home a section at a time (one step, a beat each: the row of posters, On the couch),
// then hands on, back from the top: the bar to your moves for real, adding a show, the week on TV, the reveal, starting a game; and you're
// set. Four are tried for real (`act`), three of them as practice runs that save nothing (watching/sheets.tsx, show/reveal.tsx TourReveal,
// couch/start-game.tsx).
//
// Each step lights the first of its `targets` that's on Home (a CSS selector), or with `union` every one of them together; none:
// nothing lit, its words stand on their own. On a step with an `act` the person taps the real thing that's lit; the plate's Tap it
// (where Next is on the others) only shakes it, and the skip pill moves on without it (tour.tsx). `part`: beats under one number, left
// out (`optional`) when the section isn't on this Home.

export type StepId = "welcome" | "home" | "shows" | "feed" | "moves" | "add" | "guide" | "reveal" | "start" | "done";

/** What this phone can do about reminders (settings/notify.tsx PhoneState): only these two ask. */
export type TourReminders = "off" | "install" | null;

export type TourAct = "moves" | "add" | "reveal" | "start";

export interface TourStep {
  id: StepId;
  title: string;
  line: string;
  /** Where it is on Home, in order of preference. */
  targets: string[];
  /** Light all of `targets` found, as one. */
  union?: boolean;
  /** One of a few beats under one number (Down Home), each a section of its own. */
  part?: string;
  /** Left out when it isn't on this Home as the tour starts (a section this Home hasn't got). */
  optional?: boolean;
  /** Its real thing to tap: the plate's words for it, Tap it (in Next's place) and the skip pill's. */
  act?: { kind: TourAct; label: string; skip: string };
}

export interface TourContext {
  solo: boolean;
  reminders: TourReminders;
  /** The show the practice adds ("The Amazing Race"), when there's one to add. */
  show: string | null;
  /** Something of yours to reveal again; else a made-up one. */
  replay: boolean;
  /** When that show has real results waiting past the one the replay plays: both episodes, so the step says the real one stays sealed. */
  sealed?: { now: number; replays: number } | null;
  /** The bar goes to a move that's due, so the moves step goes there for real. */
  moves: boolean;
  /** Home has nothing to put up yet (hub/channels/first-page.tsx): its one card is what's up top. */
  first?: boolean;
}

export function tourSteps({ solo, reminders, show, replay, sealed = null, moves, first = false }: TourContext): TourStep[] {
  // What the show on screen says and the one thing to do on it; on the first page, its card.
  const top = first ? ["[data-next-thing]"] : ["[data-act]", "[data-says]"];
  return [
    { id: "welcome", title: "Welcome", line: "Watch with your people. Make any show a game.", targets: [] },
    { id: "home", title: "Your Home", line: first ? "What needs you is always up top." : "One show at a time, and the first thing it needs from you.", targets: top, union: true },
    // Down Home (the user, 2026-11-01): a beat a section, in Home's order, Next from one to the next.
    { id: "shows", part: "down", optional: true, title: "Your shows", line: "Tap a poster to bring up that show. Slide the row to see the rest.", targets: ["[data-your-shows]"] },
    { id: "feed", part: "down", optional: true, title: "On the couch", line: "What everyone's up to: picks, results, chat.", targets: ["[data-feed-list]"] },
    // Back up top, hands on: the bar goes to the moves you need to make, for real (the tour waits: tour/back.tsx).
    moves
      ? { id: "moves", title: "Your moves", line: "Tap the yellow bar: it takes you straight to your move.", targets: ['[data-status="moves"]'], act: { kind: "moves", label: "Tap it", skip: "Skip this step" } }
      : { id: "moves", title: "Your moves", line: "When something needs you, it shows up here, one tap away.", targets: top },
    // Practice saves nothing; what it adds sits on Home for the tour, then goes (the user, 2026-11-01).
    {
      id: "add",
      title: "Add a show",
      line: show ? `Let's add ${show}. Practice: nothing's saved.` : "Add any show you watch. Practice: nothing's saved.",
      targets: ["[data-add-show-poster]", "[data-next-thing]"],
      act: { kind: "add", label: "Tap it", skip: "Skip adding a show" },
    },
    // Where shows you add go, with what the demo added in it for a moment.
    { id: "guide", title: "The week on TV", line: "Shows you add are here on their day. Slide along for the rest of the week.", targets: ["[data-guide]"] },
    {
      id: "reveal",
      title: "Results wait for you",
      // Real results waiting: say they stay sealed, since the plate shows the replay's episode (the critique, 2026-11-01).
      line: !replay
        ? "Nothing shows until you say you've seen it. Try a made-up one."
        : sealed
          ? `Nothing shows until you say you've seen it. Episode ${sealed.now} stays sealed: this replays Episode ${sealed.replays}.`
          : "Nothing shows until you say you've seen it. This replays your last one.",
      // (With nothing of theirs to play again, whatever's up top: there's always something to tap.)
      targets: ['[data-status="reveal"]', ...top, "[data-next-thing]"],
      act: { kind: "reveal", label: "Tap it", skip: "Skip the reveal" },
    },
    solo
      ? { id: "start", title: "Start a game", line: "Games are played on a couch: start one, and bring your people.", targets: ["[data-next-thing]", "[data-foot-join]"] }
      : {
          id: "start",
          title: "Start a game",
          line: show ? `Make a Prediction Sheet for ${show}. Practice again: nothing's saved.` : "Make a Prediction Sheet. Practice again: nothing's saved.",
          targets: ["[data-top-start]"],
          act: { kind: "start", label: "Tap it", skip: "Skip starting a game" },
        },
    // The wrap: reminders first where this phone can get them (the tour's most useful end: the critique, 2026-11-01).
    {
      id: "done",
      title: "That's a wrap",
      line:
        reminders === "off"
          ? "Want a nudge before your picks lock?"
          : reminders === "install"
            ? "Add Game Your Show to your Home Screen, and we'll remind you before your picks lock."
            : "That's the tour. It's in Help, under your picture, when you want it again.",
      targets: [],
    },
  ];
}

/** Each step's number, beats of one part sharing theirs, and how many there are. */
export function numbered(steps: TourStep[]): { nums: number[]; of: number } {
  let n = 0;
  const nums = steps.map((s, i) => (s.part && steps[i - 1]?.part === s.part ? n : ++n));
  return { nums, of: n };
}
