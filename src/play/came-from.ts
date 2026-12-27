// Whether this page was opened from inside the app, by a game's own link (/play#start-<event>, /play#join-<event>: src/new/sports/lobbies.tsx) or back into a friends' room
// (/play#back-KQRM: src/lib/rejoin.ts). Then leaving is back to the page of the app they
// were on, where Watch along asks who with again, and not this page's own door, which they never came by. Read as the page loads: the address is the room's own a moment later.
const from = (() => {
  if (typeof document === "undefined" || !/^#((start|join)-\d|back-[A-Z]{4}$)/.test(location.hash)) return null;
  try {
    const by = new URL(document.referrer);
    return by.origin === location.origin && !/^\/play(\/|$)/.test(by.pathname) ? { length: history.length } : null;
  } catch {
    // Opened by itself, or by a page that doesn't say.
    return null;
  }
})();
/** Back to it, where it's still the page behind this one (nothing's been opened from here since). False: there's no such page. */
export function backToApp(): boolean {
  if (!from || history.length !== from.length) return false;
  // Come forward to again as the browser kept it, this page's line to its room is shut: it's opened again.
  addEventListener("pageshow", (e) => e.persisted && location.reload(), { once: true });
  history.back();
  return true;
}
