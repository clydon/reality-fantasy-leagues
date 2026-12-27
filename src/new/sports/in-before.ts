// The game this phone's been waiting for in its watch along, and when it last saw that it hadn't begun. Being there before it starts is the answer to where to watch from, so as it begins it
// goes live by itself, a score that's hidden with it (the user, 2026-12-27); kept, so the phone closing the app over the kickoff doesn't lose the place. One at a time: nobody waits for two.
const KEY = "gys-in-before";

/** When it was last seen not to have begun, or null: they weren't there. */
export function waitedTill(event: string): number | null {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? "null") as unknown;
    return Array.isArray(x) && x[0] === event && typeof x[1] === "number" ? x[1] : null;
  } catch {
    return null;
  }
}
export function noteWaiting(event: string, at: number): void {
  try {
    localStorage.setItem(KEY, JSON.stringify([event, at]));
  } catch {
    // Not kept: it holds while the page is open.
  }
}
/** Left by their own hand: they aren't waiting for it any more. */
export function stopWaiting(event: string): void {
  try {
    if (waitedTill(event) != null) localStorage.removeItem(KEY);
  } catch {
    // Nothing was kept.
  }
}
