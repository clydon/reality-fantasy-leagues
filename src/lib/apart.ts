// "Let my picks fill seats in public games", off, on this phone (Settings; user_settings.fills_seats). The app leaves word of it here, and gameyourshow.com/play, on the same address, tells a room to leave
// whoever plays on this phone out of what it keeps of the night (rooms/src/night.ts), and nothing else. In a file of its own: what speaks to a room has no way to who's signed in (lib/party.ts). It stays as
// they sign out, till an account that has it on is in here: they're the same person, and so a room that's told can't take it for somebody signed in.
const KEY = "gys-play:apart";
/** Written in this tab; another tab's is the browser's own word for it. */
const SAID = "gys-apart";

export function isApart(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}
/** As our server has it, for whoever's signed in here. Not known, and what's there stands. */
export function sayFills(fills: boolean | null | undefined) {
  if (fills == null || fills === !isApart()) return;
  try {
    if (fills) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, "1");
  } catch {
    // Storage off or full: what our server has still stands for everything but a football room.
  }
  if (typeof dispatchEvent === "function") dispatchEvent(new Event(SAID));
}
export function onApart(fn: () => void) {
  addEventListener(SAID, fn);
  addEventListener("storage", fn);
  return () => {
    removeEventListener(SAID, fn);
    removeEventListener("storage", fn);
  };
}
