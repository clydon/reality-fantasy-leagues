// The question that's up, kept on the phone with how long it has: a page that's opened again, or come back to, brings it back with what's left of its time. One that's been put away, or whose
// time went, is taken off it and waits in Calls.
interface Kept {
  play: string;
  /** When its time's up (this phone's clock). */
  until: number;
}
/** With less than this left there's no time to read it. */
const LEAST_MS = 2_000;
/** For the visit, where storage isn't there (a private window). */
const visit = new Map<string, Kept | null>();

export function keepUp(key: string, x: Kept | null) {
  visit.set(key, x);
  try {
    if (x) localStorage.setItem(key, JSON.stringify(x));
    else localStorage.removeItem(key);
  } catch {
    // Remembered for the visit.
  }
}
export function stillUp(key: string, now = Date.now()): Kept | null {
  let x = visit.get(key) ?? null;
  try {
    x = JSON.parse(localStorage.getItem(key) ?? "null") as Kept | null;
  } catch {
    // The visit's, then.
  }
  return typeof x?.play === "string" && typeof x.until === "number" && x.until - now > LEAST_MS ? x : null;
}
