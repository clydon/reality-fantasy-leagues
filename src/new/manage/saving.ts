import type { BoardState, Tap } from "@/lib/game/game-taps";

// Saving what's tapped on a game's settings (docs/design-round/game-board-shape.md): on the screen at once, sent once the tapping stops, and one "Saved" for the whole sheet when it's shut.
// What's tapped with no sheet over it (a row of Advanced) is its own: saved, and said, once the tapping stops.
// If it can't be saved, everything not yet saved goes back to how it was. No React and no server here: use-board.ts gives it both, tests/board-saving.test.js holds it.

/** A tap, and what it does to a game. */
export interface Edit {
  t: Tap;
  to: (was: BoardState) => BoardState;
}
/** One sheet's: sent under one batch however many times, so it's one line and one Undo. */
interface Sheet {
  batch: string;
  /** Not yet answered, in the order they were tapped; `sent`: on its way. */
  edits: (Edit & { sent: boolean })[];
  shut: boolean;
  /** There's no sheet to shut: it's done once the tapping stops. */
  alone: boolean;
  /** What its Undo takes back, once something of it is in and still different. */
  kept: string | null;
}
export interface Saving {
  /** What's been tapped and isn't in yet, to draw over what the server last said. */
  waiting: readonly Edit[];
  /** The last send didn't go: why. Till something else is tapped. */
  failed: string | null;
}
export interface SaverOf<Page> {
  /** Sends some taps; the page as it is then, and the batch (null: it's as it was before the sheet). `last`: the phone's leaving, so it has to outlive the page. */
  send: (taps: Tap[], batch: string, last: boolean) => Promise<{ board: Page; batch: string | null }>;
  /** What the server says it is now; done once it's on the screen. */
  landed: (page: Page) => void | Promise<void>;
  /** The sheet's shut and it's all in. */
  saved: (batch: string) => void;
  /** It couldn't be saved, and its sheet's gone, so nothing on the screen says so. */
  wrong: (why: string) => void;
  newBatch: () => string;
  /** How long the tapping has to stop for. */
  waitMs?: number;
  why?: (e: unknown) => string;
}
export interface Saver {
  now: () => Saving;
  listen: (l: () => void) => () => void;
  tap: (e: Edit, o?: { alone?: boolean }) => void;
  /** The sheet's shut: what's left goes now. */
  shut: () => void;
  /** The phone's leaving the page: what's left goes now, and outlives it. */
  leave: () => void;
}

export function makeSaver<Page>(o: SaverOf<Page>): Saver {
  let sheets: Sheet[] = [];
  let failed: string | null = null;
  let going = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let shown: Saving = { waiting: [], failed: null };
  const listeners = new Set<() => void>();
  const say = () => {
    shown = { waiting: sheets.flatMap((s) => s.edits), failed };
    listeners.forEach((l) => l());
  };
  const flush = async (last = false): Promise<void> => {
    clearTimeout(timer);
    // One at a time, a sheet at a time: what's tapped meanwhile goes in the next.
    if (going) return;
    const s = sheets[0];
    if (!s) return;
    const mine = s.edits.filter((e) => !e.sent);
    if (!mine.length) {
      if (!s.shut) return;
      sheets = sheets.slice(1);
      if (s.kept) o.saved(s.kept);
      return flush(last);
    }
    mine.forEach((e) => (e.sent = true));
    going = true;
    try {
      const r = await o.send(mine.map((e) => e.t), s.batch, last);
      s.kept = r.batch;
      // What it is now is drawn before what was tapped is let go: there's never a moment of neither.
      await o.landed(r.board);
      s.edits = s.edits.filter((e) => !mine.includes(e));
      say();
    } catch (e) {
      failed = o.why?.(e) ?? (e as Error).message;
      // Whatever was tapped after it was tapped on what isn't so.
      const gone = s.shut;
      sheets = sheets.slice(1);
      if (!gone) sheets = [{ ...s, edits: [], batch: s.kept ? s.batch : o.newBatch() }];
      else if (s.kept) o.saved(s.kept);
      if (gone) o.wrong(failed);
      say();
    } finally {
      going = false;
    }
    // (Shut while it was on its way, or tapped since: neither waits for a timer that's gone by.)
    if (sheets[0]?.shut || sheets[0]?.edits.length) return flush(last);
  };
  return {
    now: () => shown,
    listen: (l) => (listeners.add(l), () => listeners.delete(l)),
    tap: (e, { alone = false } = {}) => {
      failed = null;
      const open = sheets.at(-1);
      const s = open && !open.shut ? open : { batch: o.newBatch(), edits: [], shut: false, alone, kept: null };
      if (s !== open) sheets = [...sheets, s];
      s.edits = [...s.edits, { ...e, sent: false }];
      say();
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (s.alone) s.shut = true;
        void flush();
      }, o.waitMs ?? 700);
    },
    shut: () => {
      const s = sheets.at(-1);
      if (s) s.shut = true;
      if (failed) {
        failed = null;
        say();
      }
      void flush();
    },
    leave: () => {
      const s = sheets.at(-1);
      if (s?.alone) s.shut = true;
      void flush(true);
    },
  };
}
