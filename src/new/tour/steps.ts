// The first-time tour's steps (docs/PLAN-first-time-tour.md version 3, the user's own outline, 2026-11-01): welcome (what the app is,
// its three ideas), what needs you up top, then down Home a section at a time (one step, a beat each: Your shows, This week on the
// couch, On the couch, More on the couch), then hands on, back from the top: the top line to your moves for real, adding a show,
// flipping a show over to your games, the TV guide's filters, the reveal, starting a game; and you're set. Five are tried for real
// (`act`), three of them as practice runs that save nothing (watching/sheets.tsx, show/reveal.tsx TourReveal, couch/start-game.tsx).
//
// Each step lights the first of its `targets` that's on Home (a CSS selector), or with `union` every one of them together; none:
// nothing lit, its words stand on their own. On a step with an `act` the person taps the real thing that's lit; the plate's Tap it
// (where Next is on the others) only shakes it (`tap`, when that's part of what's lit), and the skip pill moves on without it
// (tour.tsx). `play`: what's lit that takes taps of its own (the guide's filter switch). `part`: beats under one number, left out
// (`optional`) when the section isn't on this Home.

export type StepId = "welcome" | "home" | "shows" | "week" | "feed" | "more" | "moves" | "add" | "flip" | "guide" | "reveal" | "start" | "done";

/** What this phone can do about reminders (settings/notify.tsx PhoneState): only these two ask. */
export type TourReminders = "off" | "install" | null;

export type TourAct = "moves" | "add" | "flip" | "reveal" | "start";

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
  /** What Tap it shakes, inside what's lit (a show's flip corner); else all that's lit. */
  tap?: string;
  /** What's lit that takes taps of its own, through the tour (the guide's filters). */
  play?: string;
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
  /** The top line goes somewhere (a move due, results in), so the moves step goes there for real. */
  moves: boolean;
  /** A show on your shelf turns over to your games (it has the corner). */
  flip: boolean;
  /** Their Home is Channels (hub/channels/): the same steps in its words, on its parts. */
  channels?: boolean;
}

/** What Channels says and lights where today's Home's words or parts aren't its own. */
const ON_CHANNELS: Partial<Record<TourStep["id"], Partial<TourStep>>> = {
  home: { line: "One show at a time, and the first thing it needs from you.", targets: ["[data-says]", "[data-act]"] },
  shows: { line: "Tap a poster to bring up that show. Slide the row to see the rest.", optional: false },
  guide: { title: "The week on TV", line: "Shows you add are here on their day. Slide along for the rest of the week." },
};

export function tourSteps({ solo, reminders, show, replay, sealed = null, moves, flip, channels = false }: TourContext): TourStep[] {
  const steps: TourStep[] = [
    { id: "welcome", title: "Welcome", line: "Watch with your people. Make any show a game.", targets: [] },
    { id: "home", title: "Your Home", line: "What needs you is always up top.", targets: ["[data-status]", "[data-upnext]"], union: true },
    // Down Home (the user, 2026-11-01): a beat a section, in Home's order, Next from one to the next.
    { id: "shows", part: "down", optional: true, title: "Your shows", line: "Every show you watch, game or not.", targets: ["[data-your-shows]"] },
    // The week's guide is its own page since the design round's step 7: its beat is "guide" below, on the hub's On TV row.
    { id: "feed", part: "down", optional: true, title: "On the couch", line: "What everyone's up to: picks, results, chat.", targets: ["[data-feed-list]"] },
    { id: "more", part: "down", optional: true, title: "More on the couch", line: "Rankings, every game and the numbers, when you want them.", targets: ["[data-more-couch]"] },
    // Back up top, hands on: the line goes to the moves you need to make, for real (the tour waits: tour/back.tsx).
    moves
      ? { id: "moves", title: "Your moves", line: channels ? "Tap the yellow bar: it takes you straight to your move." : "Tap the white plate: it takes you straight to your move.", targets: ['[data-status="moves"]'], act: { kind: "moves", label: "Tap it", skip: "Skip this step" } }
      : { id: "moves", title: "Your moves", line: "When something needs you, it shows up here, one tap away.", targets: channels ? ["[data-act]", "[data-says]"] : ["[data-status]", "[data-upnext]"] },
    // Practice saves nothing; what it adds sits on Home for the tour, tagged Practice, then goes (the user, 2026-11-01).
    {
      id: "add",
      title: "Add a show",
      line: show ? `Let's add ${show}. Practice: nothing's saved.` : "Add any show you watch. Practice: nothing's saved.",
      targets: ["[data-add-show-poster]", "[data-guide-add]"],
      act: { kind: "add", label: "Tap it", skip: "Skip adding a show" },
    },
    ...(flip
      ? [
          {
            id: "flip" as const,
            title: "Flip a show",
            line: "Tap a show's corner to see your games on it.",
            targets: ["[data-poster]:has([data-flip])"],
            tap: "[data-flip]",
            act: { kind: "flip" as const, label: "Tap it", skip: "Skip this step" },
          },
        ]
      : []),
    // Where shows you add go, with what the demo added in it for a moment: the hub's On TV row, the guide's door (step 7).
    {
      id: "guide",
      title: "On TV",
      line: solo ? "Shows you add land here. Tap it for the week, all of TV and sports." : "Shows you add land here, for your couch too. Tap it for the whole week.",
      targets: ["[data-guide]"],
    },
    {
      id: "reveal",
      title: "Results wait for you",
      // Real results waiting: say they stay sealed, since the plate shows the replay's episode (the critique, 2026-11-01).
      line: !replay
        ? "Nothing shows until you say you've seen it. Try a made-up one."
        : sealed
          ? `Nothing shows until you say you've seen it. Episode ${sealed.now} stays sealed: this replays Episode ${sealed.replays}.`
          : "Nothing shows until you say you've seen it. This replays your last one.",
      targets: ['[data-upnext-plate="reveal"]', '[data-status="reveal"]', "[data-upnext]"],
      act: { kind: "reveal", label: "Tap it", skip: "Skip the reveal" },
    },
    solo
      ? { id: "start", title: "Start a game", line: "Games are played on a couch: start one, and bring your people.", targets: ["[data-next-thing]", "[data-foot-join]"] }
      : {
          id: "start",
          title: "Start a game",
          line: show ? `Make a Prediction Sheet for ${show}. Practice again: nothing's saved.` : "Make a Prediction Sheet. Practice again: nothing's saved.",
          // Channels' own Games button, else the one beside the bell: Home's foot went with its redesign.
          targets: ["[data-foot-start]", "[data-top-start]"],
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
  // (Channels has no list of its other pages: each is where it belongs.)
  return channels ? steps.filter((s) => s.id !== "more").map((s) => ({ ...s, ...ON_CHANNELS[s.id] })) : steps;
}

/** Each step's number, beats of one part sharing theirs, and how many there are. */
export function numbered(steps: TourStep[]): { nums: number[]; of: number } {
  let n = 0;
  const nums = steps.map((s, i) => (s.part && steps[i - 1]?.part === s.part ? n : ++n));
  return { nums, of: n };
}
