// When a pick that came late was really tapped, by nobody's word alone (the user, 2026-12-25, a pick with no signal; src/lib/server/late-pick.ts). The
// phone says when, by the server's time carried on; it could be wrong, or set back. So it's held to two more clocks: the phone's own as it stood at the
// tap, and how far that clock was from the server's when the server last heard from that phone, before the tap (phone-clock.ts). All three have to
// agree, the phone's clock has to be where it was when it comes back, and of the times they give the latest is the one that counts: every way a
// slow answer can bend one of them makes the tap later than it was, never earlier. Pure; tests/late-clock.test.js.

/** How far two sights of one clock may part and be the same clock: a slow answer's delay. */
export const AGREE_MS = 10_000;

/** What the phone says of a tap. */
export interface Said {
  /** The server's time as the phone carried it on, at the tap. */
  tapped: number | null;
  /** The phone's own clock at the tap. */
  wall: number | null;
  /** Its page saw that clock go back since it last heard from the server. */
  moved: boolean;
}
/** The phone's clock as the server has seen it: `off`, the server's time less the phone's. */
export interface Sight {
  off: number;
  /** Since when it's been that far off, by the server. */
  since: number;
  /** The last time the server saw it so. */
  seen: number;
}

/** When it was tapped, by the server's time; null where the clocks don't bear it out. `now`: the phone's clock as this came, seen just now. */
export function tappedAt(said: Said, before: Sight | null, now: Sight | null, at: number): number | null {
  if (said.tapped === null || said.wall === null || said.moved) return null;
  // Never seen before the tap, or set since: there's nothing to hold it to.
  if (!before || !now || before.since > said.wall + before.off || Math.abs(now.off - before.off) > AGREE_MS) return null;
  const byWall = said.wall + before.off;
  if (Math.abs(byWall - said.tapped) > AGREE_MS) return null;
  // What the clocks could still be out by together goes on top, so nothing tapped after the start is ever taken for before it: the price is that one
  // tapped in the last ten seconds, with no signal, isn't either.
  const when = Math.max(byWall, said.tapped);
  return when > at + AGREE_MS ? null : Math.min(when + AGREE_MS, at);
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);
/** The three, off a request's body. */
export const saidOf = (b: { tapped?: unknown; wall?: unknown; moved?: unknown }): Said => ({ tapped: num(b.tapped), wall: num(b.wall), moved: b.moved === true });

/** Whether a phone's clock has been set back since its page last heard from the server, by the page's own steady running: the two part by more as the
 *  phone sleeps, never by less. */
export class ClockWatch {
  private high: number | null = null;
  private back = false;
  constructor(private wall: () => number, private run: () => number) {}
  look(): boolean {
    const d = this.wall() - this.run();
    if (this.high !== null && d < this.high - 3_000) this.back = true;
    this.high = Math.max(this.high ?? d, d);
    return this.back;
  }
  /** The server's said the time: from here on. */
  heard(): void {
    this.back = false;
    this.high = this.wall() - this.run();
  }
}
