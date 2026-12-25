// Reopening the installed app where you left off, on the new design (classic's own is lib/last-page.ts, which only runs
// on classic's pages). Phones quietly close an installed app in the background, often within minutes, and the next tap on
// the icon is a fresh launch at the start URL ("/", which next.config.ts sends on to /home). Within RESUME_WINDOW of last
// using the app, that launch goes back to the page you were on -- a game, Tonight, the chat -- instead of Home. Back after
// longer means "what's new", which is Home's job. Per device (localStorage).
//
// Watching along, it goes back for as long as what you're watching is likely on, however long ago you left (BACKLOG 955; the user,
// 2026-12-24: "PWA have a stubborn habit of managing itself and closing on its own"): a game's three hours are when a phone closes an
// app most. The watch along says till when, for you: a game's end and as far as you're behind it, what's left of an episode
// (new/last-page.tsx useWatching); nothing once you've had its end. Left on purpose (its x, Home, another page), the page remembered
// is the one you went to, so nobody's taken back to what they closed; and the way out is Home, by its x or the phone's back.
//
// Two halves: src/new/last-page.tsx remembers each signed-in page as you arrive on it and stamps it when the app is
// hidden; resumeBootScript() runs in the root layout's <head>, before anything paints, and replaces a fresh launch's
// "/" or "/home" with the remembered page. Only:
//   - in the installed app (a browser tab's address bar means what it says),
//   - on a launch: once per launch (sessionStorage, which a relaunch starts empty), never on a reload,
//   - at the start URL with no query (a notification's link or a shared link wins; a push that opens the start URL itself
//     says it's one, PUSHED, public/sw.js),
//   - within RESUME_WINDOW, or while what you were watching is on. `at` is when you last LEFT the app, not when you arrived
//     on the page.
// A game is opened over Home, the page a launch asks for anyway: only its address changes, so there's no second page to wait
// for. Till it's drawn the screen is the app's own night with the game's name (globals.css, html[data-reopening]), never Home.
// Signing out forgets it (lib/auth-client.ts), so the next person on the phone starts at Home.

export const RESUME_KEY = "gys.lastPage";
export const RESUME_LAUNCHED_KEY = "gys.launched";
/** The watch along this launch put you back on (its address; sessionStorage): the phone's back from it goes Home (phone-back.tsx), and
 *  an episode's clock runs on with nothing asked (watch-return.tsx). */
export const RESUME_REOPENED_KEY = "gys.reopened";
/** How far down the page this launch put you back on you were (sessionStorage; new/last-page.tsx takes you there once it's long enough). */
export const RESUME_DOWN_KEY = "gys.reopened.y";
/** What was in your hands in a watch along (new/in-hand.ts): half a line typed, the look that was open. */
export const IN_HAND_KEY = "gys.in-hand";
/** On the address a push opens when that's the start URL (public/sw.js): a tap on a push is never taken for one on the icon. */
export const PUSHED = "#push";
// 20 minutes (the user, 2026-12-21: six hours brought them back to a page they'd long finished with).
export const RESUME_WINDOW = 20 * 60 * 1000;

export interface ResumePage {
  userId: string;
  path: string;
  at: number;
  /** How far down it, in px. */
  y?: number;
  /** Watching along: till when it's likely on for you, and its name ("Texans at Eagles", "Ep 7"). */
  on?: { until: number; name: string };
}

// Pushed screens that are a moment, not a place: the reveal (results you've seen by the time you're back), Make it a game
// (a flow you finish and leave). Reopening goes to the screen under them.
const NOT_REOPENED_PAGES = ["reveal", "make"];

/** Whether a page's a watch along: a sport's game (sports/live-open.tsx) or an episode (show/watch-open.tsx), over whatever's under it. */
export const isWatchPage = (address: string): boolean => /[?&]page=(live|watch)(&|$)/.test(address);

/** The address to remember for a page: its path and query, less what shouldn't reopen. Null: nothing to remember. */
export function pathToRemember(pathname: string, search: string): string | null {
  if (!pathname.startsWith("/") || pathname.startsWith("//")) return null;
  const query = new URLSearchParams(search);
  // A game, wherever it was opened from: over Home.
  const [league, event] = [query.get("league"), query.get("event")];
  if (query.get("page") === "live" && league && event) return `/home?${new URLSearchParams({ page: "live", league, event })}`;
  if (NOT_REOPENED_PAGES.includes(query.get("page") ?? "")) return pathname;
  const q = query.toString();
  return q ? `${pathname}?${q}` : pathname;
}

export function forgetResumePage() {
  try {
    localStorage.removeItem(RESUME_KEY);
    localStorage.removeItem(IN_HAND_KEY);
  } catch {
    /* nothing remembered to forget */
  }
}

/** How long the cover stays over a watch along that isn't drawn yet: past it, whatever's there (its frame, with the way back). */
const COVER_MS = 2500;

/** The <head> script: a fresh launch at "/" or "/home" goes to the remembered page before the first paint. Only emitted
 *  for a request with a session cookie (signed out, there's nothing to go back to). */
export const RESUME_BOOT_SCRIPT = `(function(){try{var s=sessionStorage,d=document.documentElement,L=location;function cover(n){d.dataset.reopening=n||"";setTimeout(function(){delete d.dataset.reopening},${COVER_MS})}
var P=L.hash==="${PUSHED}";if(P)history.replaceState(history.state,"",L.pathname+L.search);
if(s.getItem("${RESUME_LAUNCHED_KEY}")){var r=JSON.parse(s.getItem("${RESUME_REOPENED_KEY}.next")||"null");if(r){s.removeItem("${RESUME_REOPENED_KEY}.next");if(r.path===L.pathname+L.search)cover(r.name)}return}
s.setItem("${RESUME_LAUNCHED_KEY}","1");if(P)return;
if(!(window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true))return;var p=L.pathname;if((p!=="/"&&p!=="/home")||L.search)return;var n=performance.getEntriesByType&&performance.getEntriesByType("navigation")[0];if(n&&n.type==="reload")return;
var v=JSON.parse(localStorage.getItem("${RESUME_KEY}")||"null"),t=Date.now();if(!v||typeof v.path!=="string"||typeof v.at!=="number")return;var o=v.on&&t<v.on.until?v.on:null;if(!o&&t-v.at>${RESUME_WINDOW})return;
if(v.path.charAt(0)!=="/"||v.path.charAt(1)==="/"||v.path.charAt(1)==="\\\\"||v.path==="/home"||v.path===p)return;
if(/[?&]page=(live|watch)(&|$)/.test(v.path)){s.setItem("${RESUME_REOPENED_KEY}",v.path);if(p==="/home"&&v.path.indexOf("/home?")===0){cover(v.on&&v.on.name);history.replaceState(history.state,"",v.path);return}s.setItem("${RESUME_REOPENED_KEY}.next",JSON.stringify({path:v.path,name:v.on&&v.on.name}))}
if(v.y>0)s.setItem("${RESUME_DOWN_KEY}",String(v.y));d.style.visibility="hidden";L.replace(v.path)}catch(e){}})()`;
