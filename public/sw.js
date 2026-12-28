// Service worker, registered by src/new/app/service-worker-registrar.tsx.
//
// Deliberately minimal. It does NOT cache pages, JS or API responses: league state, scores and chat
// have to be live, and a cache-first service worker serving yesterday's standings is the classic PWA
// failure. Its only jobs are
//   1. to exist with a fetch handler, which some Android browsers still require before they'll
//      offer "Install app", and
//   2. to show a friendly offline screen when a page navigation fails for lack of network, instead
//      of the browser's own error page -- which inside an installed app looks like the app is broken.
//
// It also receives Web Push messages (sent by src/lib/server/push-core.js) and opens the right page
// when one is tapped -- see the push/notificationclick handlers at the bottom.
//
// And it brings along a tab left open since before the older design came out (December 2026): see the fetch handler.
//
// Bump VERSION when this file's behaviour, offline.html or the precached icons change.
const VERSION = "v10";
const CACHE = `rfl-offline-${VERSION}`;
const ICON = "/icons/icon-192.png";
// A phone keeps only the shape of a badge (its see-through parts), so the icon, which has none, showed as a white square in the status bar.
const BADGE = "/icons/badge-96.png";
const PRECACHE = ["/offline.html", ICON];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("rfl-offline-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  // Only a page of the older design asks for this, every 15 seconds, and its server is gone: that tab would sit on yesterday's results for
  // ever, each tap an error. Loading its own address again, with the game it was on, opens the page that does its job now
  // (src/lib/old-addresses.ts). For taking out once nobody can have such a tab open: a few weeks.
  const old = /^\/api\/leagues\/([^/]+)\/state$/.exec(new URL(req.url).pathname);
  if (old && event.clientId) {
    event.waitUntil(
      self.clients.get(event.clientId).then((tab) => {
        if (!tab || !("navigate" in tab)) return;
        const to = new URL(tab.url);
        to.searchParams.set("league", old[1]);
        return tab.navigate(to.href).catch(() => {});
      })
    );
    return;
  }
  // Only top-level page loads get the offline fallback. Everything else -- API calls, JS chunks,
  // images -- goes straight to the network untouched, so the app behaves exactly as it does without
  // a service worker whenever there IS a connection. The offline page's own picture is kept with it (2026-12-23: it was
  // precached and never served, so the page showed a broken picture).
  if (new URL(req.url).pathname === ICON) return event.respondWith(fetch(req).catch(() => caches.match(ICON)));
  if (req.mode !== "navigate") return;
  event.respondWith(page(req));
});

/**
 * A page somebody asked for. One that didn't come is asked for twice more before they're told anything: with the phone just woken, or gone from one network to another, the first ask can fail where the next
 * one doesn't, and "You're offline" over a site that's up reads as the site being down (December 27, 2026: four openings in a row). A phone that knows it has no connection is told at once, and nothing that
 * sends something is ever sent twice.
 */
async function page(req) {
  const again = req.method === "GET" ? [400, 1500] : [];
  for (let i = 0; ; i++) {
    try {
      return await fetch(req);
    } catch {
      if (i >= again.length || self.navigator.onLine === false) {
        const sorry = await caches.match("/offline.html");
        // Opening by itself would send a form again, so that one waits for a tap (offline.html, `data-sent`).
        return req.method === "GET" || !sorry ? sorry : new Response((await sorry.text()).replace("<main>", "<main data-sent>"), { headers: sorry.headers });
      }
      await new Promise((ok) => setTimeout(ok, again[i]));
    }
  }
}

// Payload shape: { title, body, url, tag, settings, quiet } -- see push-core.js's sendPush. `quiet`: an alert that grew takes the old one's
// place without buzzing again. `settings` (settings Round 1): where a
// "Notification settings" button opens, on phones that show buttons on a notification (Android, computers; iPhone shows none).
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Game Your Show";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: ICON,
      badge: BADGE,
      // Same tag replaces the previous notification instead of stacking: five chat messages become
      // one up-to-date alert, not five.
      tag: data.tag,
      renotify: !!data.tag && !data.quiet,
      actions: data.settings ? [{ action: "settings", title: "Notification settings" }] : [],
      data: { url: data.url || "/", settings: data.settings || null },
    })
  );
});

// Tapping a notification: reuse an already-open app window (navigating it to the target page)
// rather than opening a second copy of the app; open a fresh one only if none is running.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const d = event.notification.data || {};
  // Its button opens where this kind of notification is set; a tap anywhere else opens what it's about.
  const target = new URL((event.action === "settings" && d.settings) || d.url || "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      for (const win of windows) {
        if (new URL(win.url).origin === self.location.origin) {
          return win.focus().then(() => ("navigate" in win ? win.navigate(target) : undefined));
        }
      }
      // Home itself, with the app closed: a launch at the start URL reads as a tap on the icon, which goes back to what you were watching. This one says
      // it's a push's (src/lib/resume-page.ts PUSHED, which takes it off the address again).
      const to = new URL(target);
      if ((to.pathname === "/" || to.pathname === "/home") && !to.search) to.hash = "push";
      return self.clients.openWindow(to.href);
    })
  );
});
