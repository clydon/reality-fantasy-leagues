// The site somebody's first page here was opened from, for the site's admins to know how people find us (server/whereabouts.ts). Its name alone, "google.com": never the page, nor what was looked for. It stays on
// their own phone, a week at most, and is sent only if they make an account in it. Every page of the site that a stranger can open first keeps it: the app's (new/shell.tsx), gameyourshow.com/play's
// (play/main.tsx) and the front page's (front2/yours/main.js).
const KEY = "gys.from";
const WEEK = 7 * 86_400_000;

/** A page's own word for what it was opened from, as its site's name: "" for none (typed in, or an app that doesn't say), null for a page of ours, which is no news. An app's is its own ("com.reddit.frontpage"). */
export function siteOf(referrer: string, ours: string): string | null {
  if (!referrer) return "";
  try {
    const u = new URL(referrer);
    const host = (u.hostname || u.pathname.replace(/^\/+/, "").split("/")[0]).toLowerCase().replace(/^www\./, "");
    if (host === ours.toLowerCase().replace(/^www\./, "")) return null;
    return /^[a-z0-9][a-z0-9.-]{1,78}[a-z0-9]$/.test(host) ? host : "";
  } catch {
    return "";
  }
}

/** Kept as the first page opens; later ones leave it. */
export function keepCameFrom(now = Date.now()) {
  try {
    if (cameFrom(now)) return;
    const site = siteOf(document.referrer, location.hostname);
    if (site !== null) localStorage.setItem(KEY, JSON.stringify({ site, at: now }));
  } catch {
    // A private window: nobody knows.
  }
}
/** What was kept, and how long ago (ms); or null. */
export function cameFrom(now = Date.now()): { site: string; ago: number } | null {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? "null") as { site?: unknown; at?: unknown } | null;
    return x && typeof x.site === "string" && typeof x.at === "number" && now - x.at < WEEK ? { site: x.site, ago: Math.max(0, now - x.at) } : null;
  } catch {
    return null;
  }
}
/** Said: the phone lets it go. */
export function forgetCameFrom() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // It wasn't there.
  }
}
