// Service worker, registered by src/new/app/service-worker-registrar.tsx.
//
// With a signal it does nothing to anything: every page, every script and every read goes to the network as if it weren't here, and what the network says is what's shown. League state, scores and
// chat have to be live, and a service worker serving yesterday's standings is the classic PWA failure. Its jobs are
//   1. to exist with a fetch handler, which some Android browsers still require before they'll
//      offer "Install app", and
//   2. what comes in place of a page that couldn't be had: the app itself, kept on the phone (docs/RELEASE-OFFLINE.md; "The kept app", below), or where there's none a friendly offline screen,
//      instead of the browser's own error page -- which inside an installed app looks like the app is broken.
//
// It also receives Web Push messages (sent by src/lib/server/push-core.js) and opens the right page
// when one is tapped -- see the push/notificationclick handlers at the bottom.
//
// And it brings along a tab left open since before the older design came out (December 2026): see the fetch handler.
//
// Bump VERSION when this file's behaviour, offline.html or the precached icons change.
const VERSION = "v11";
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
  // A file of the app's own code, for the kept app or with no signal: what's kept is that very file, since each is named by what's in it. Any other page's, with a signal, isn't touched.
  if (req.method === "GET" && new URL(req.url).pathname.startsWith("/_next/static/") && (apps.has(event.clientId) || self.navigator.onLine === false)) return event.respondWith(keptFile(req));
  // A picture, the same: one the phone has had on a page it keeps.
  if (req.method === "GET" && req.destination === "image" && new URL(req.url).pathname !== ICON && (apps.has(event.clientId) || self.navigator.onLine === false)) return event.respondWith(keptPicture(req));
  if (new URL(req.url).pathname === ICON) return event.respondWith(fetch(req).catch(() => caches.match(ICON)));
  if (req.mode !== "navigate") return;
  event.respondWith(page(req, event));
});

/**
 * A page somebody asked for. One that didn't come is asked for twice more before they're told anything: with the phone just woken, or gone from one network to another, the first ask can fail where the next
 * one doesn't, and "You're offline" over a site that's up reads as the site being down (December 27, 2026: four openings in a row). A phone that knows it has no connection is told at once, and nothing that
 * sends something is ever sent twice.
 *
 * One of the signed-in app's own opens the kept app instead, where there's one: after the first two tries, or as soon as the network has said nothing for SLOW_MS. It freshens itself the moment there's a
 * signal, so it's never a wrong turn; and what the network says in time is always what's shown.
 */
async function page(req, event) {
  const again = req.method === "GET" ? [400, 1500] : [];
  const at = new URL(req.url);
  const ours = req.method === "GET" && APP_PAGES.test(at.pathname) && !(at.pathname === "/" && at.search);
  const wait = Date.now() - reachedAt < 60_000 ? REACHED_MS : SLOW_MS;
  reachedAt = 0;
  for (let i = 0; ; i++) {
    try {
      const res = await (ours ? inTime(fetch(req), wait) : fetch(req));
      heard(event, at, ours, res);
      return res;
    } catch {
      const off = self.navigator.onLine === false;
      if (ours && (off || i > 0 || Date.now() - lostAt < 15_000)) {
        lostAt = Date.now();
        const app = await openApp(event);
        if (app) return app;
      }
      if (i >= again.length || off) {
        const sorry = await caches.match("/offline.html");
        // Opening by itself would send a form again, so that one waits for a tap (offline.html, `data-sent`).
        return req.method === "GET" || !sorry ? sorry : new Response((await sorry.text()).replace("<main>", "<main data-sent>"), { headers: sorry.headers });
      }
      await new Promise((ok) => setTimeout(ok, again[i]));
    }
  }
}

// ---- The kept app (docs/RELEASE-OFFLINE.md) ----
//
// /kept-app is one page that draws the whole signed-in app from what the phone keeps already (src/new/kept-app/app.tsx). It's kept here with every file it names, all of one release, in a cache of that
// release's own: got whole in the background and only then switched to, so it's never half of one and half of another. It holds nothing about anybody. What's noted of it (NOTE): `now`, the release that's
// kept whole; `bad`, one that wouldn't start, never kept again; `tries`, how often it's been handed over since it last said it had started.
//
// Asked of the server: /api/kept-app, which says which release it is and whether phones are to keep the app at all. "Not at all" (KEPT_APP=off there) and everything here goes, at the next page this phone
// opens with a signal.

/** The signed-in app's own pages (src/lib/kept-app.ts APP_PAGES has the same: tests/kept-app.test.js), and the icon's address. */
const APP_PAGES = /^\/(?:(?:home|games|chat|show|league|settings|parties|desk)(?:\/|$)|$)/;
const APP = "gys-app-";
const NOTE = `${APP}note`;
const APP_PAGE = "/kept-app";
/** The pictures on the pages the phone keeps (faces, a show's art, a team's logo), the last MOST_PICTURES it's had on screen. They go with the app, whoever's they were. */
const PICTURES = `${APP}pictures`;
const MOST_PICTURES = 250;
/** One bigger than this is somebody's moving picture, not a face. */
const PICTURE_MOST = 700_000;
/** A page the network's said nothing of for this long has no signal to speak of. (The live server answers in well under a second.) */
const SLOW_MS = 6_000;
const REACHED_MS = 12_000;
/** The windows the kept app was handed to since this worker started. */
const apps = new Set();
let lostAt = 0;
/** The kept app has just had an answer from the server: the next page is waited for longer, or on a slow line it would only ever come back to itself. */
let reachedAt = 0;
let askedAt = 0;
let keeping = null;
let forgets = 0;

const note = async () => {
  try {
    return (await (await (await caches.open(NOTE)).match("/note"))?.json()) || {};
  } catch {
    return {};
  }
};
const write = async (n) => (await caches.open(NOTE)).put("/note", new Response(JSON.stringify(n)));

/** The network's answer; past `ms`, no answer, but only where there's an app to open instead. */
function inTime(asked, ms) {
  let t;
  const slow = new Promise((_, no) => {
    t = setTimeout(async () => {
      if ((await note()).now) {
        lostAt = Date.now();
        no(new Error("slow"));
      }
    }, ms);
  });
  return Promise.race([asked, slow]).finally(() => clearTimeout(t));
}

/** The kept app, for whatever address was asked for; null where there's none, or it's been handed over again and again and never once started. */
async function openApp(event) {
  try {
    const n = await note();
    if (!n.now) return null;
    const page = await (await caches.open(APP + n.now)).match(APP_PAGE);
    if (!page) return null;
    const tries = (n.tries || 0) + 1;
    // (A reload and an impatient second tap come before it can say so: it's given time as well as tries.)
    if (tries > 4 && Date.now() - (n.first || 0) > 30_000) {
      await letGo({ bad: n.now });
      return null;
    }
    await write({ ...n, tries, first: n.first || Date.now() });
    if (event.resultingClientId) apps.add(event.resultingClientId);
    return page;
  } catch {
    return null;
  }
}

/** A file of the kept app's. One it hasn't is the network's to say. */
async function keptFile(req) {
  return (await caches.match(req, { ignoreVary: true })) || fetch(req);
}

async function keptPicture(req) {
  return (await caches.match(req.url, { cacheName: PICTURES, ignoreVary: true })) || fetch(req);
}

/** Pictures a page has just had on screen: from the browser's own store, so nothing's sent for twice. Only beside a kept app. */
async function keepPictures(urls) {
  if (!Array.isArray(urls) || !(await note()).now) return;
  const from = forgets;
  const box = await caches.open(PICTURES);
  for (const u of urls.slice(0, 120)) {
    try {
      if (await box.match(u, { ignoreVary: true })) continue;
      const ours = new URL(u).origin === self.location.origin;
      // Another site's as one we may read, where it lets us; one that doesn't is kept unread.
      const r = await fetch(u, { cache: "force-cache", priority: "low" }).catch(() => (ours ? null : fetch(u, { mode: "no-cors", cache: "force-cache" })));
      if (!r || !(r.ok || r.type === "opaque") || Number(r.headers.get("content-length") || 0) > PICTURE_MOST) continue;
      // (Signed out while it was coming.)
      if (forgets !== from) return void (await caches.delete(PICTURES));
      await box.put(u, r);
    } catch {
      // It's only a picture.
    }
  }
  const all = await box.keys();
  await Promise.all(all.slice(0, Math.max(0, all.length - MOST_PICTURES)).map((k) => box.delete(k)));
}

/** The app gone from this phone, all of it, but for what's to be remembered (`bad`). */
async function letGo(left) {
  forgets++;
  await Promise.all((await caches.keys()).filter((k) => k.startsWith(APP)).map((k) => caches.delete(k)));
  if (left) await write(left);
}

/** Which release the server's on, and whether to keep it: null where it couldn't be asked. */
async function says() {
  askedAt = Date.now();
  try {
    const r = await fetch("/api/kept-app", { cache: "no-store" });
    const s = r.ok ? await r.json() : null;
    return s && typeof s.on === "boolean" ? s : null;
  } catch {
    return null;
  }
}

/** A page came from the network. Being asked to sign in, or given the front page (which nobody signed in is: next.config.ts sends them on to Home): the app's nobody's now. Else, a little after, whether it's still to be kept: the way back works with no page's help. */
function heard(event, at, ours, res) {
  lostAt = 0;
  if (at.pathname === "/signin" || (ours && at.pathname === "/" && res.type === "basic" && res.ok)) return void event.waitUntil(caches.has(NOTE).then((any) => any && letGo()));
  if (!ours || Date.now() - askedAt < 60_000) return;
  askedAt = Date.now();
  event.waitUntil(
    (async () => {
      if (!(await caches.has(NOTE))) return;
      await new Promise((ok) => setTimeout(ok, 3_000));
      const s = await says();
      if (s && !s.on) await letGo();
    })()
  );
}

/** Every file of ours a page or a script names: its scripts, its styles, the fonts it asks for first, and the parts of the app a script only brings when they're opened. */
const named = (text) => [...new Set([...text.matchAll(/static\/(?:chunks|css|media)\/[\w.~-]+\.(?:js|css|woff2)/g)].map((m) => `/_next/${m[0]}`))];

/** Keeps the release that's live, if it isn't kept already: all of it, or none. */
async function keep() {
  const s = await says();
  if (!s) return;
  if (!s.on) return letGo();
  const was = await note();
  if (was.bad === s.release) return;
  if (was.now === s.release && (await (await caches.open(APP + was.now)).match(APP_PAGE))) return tidy(APP + was.now);
  const from = forgets;
  let name = null;
  try {
    const got = await fetch(APP_PAGE, { cache: "no-store", priority: "low" });
    if (!got.ok || got.redirected) return;
    const html = await got.text();
    const release = /name="gys-release" content="([\w-]+)"/.exec(html)?.[1];
    if (!release || release === was.bad) return;
    name = APP + release;
    await caches.delete(name);
    const box = await caches.open(name);
    const files = named(html);
    const seen = new Set(files);
    let bytes = html.length;
    let out = 0;
    // One that's still coming may name another.
    const more = async () => {
      while (!files.length && out) await new Promise((ok) => setTimeout(ok, 20));
      return files.pop();
    };
    // Four at a time, after anything the page wants. What the last release had is already here, and most of the rest is in the browser's own store.
    await Promise.all(
      [0, 1, 2, 3].map(async () => {
        for (let f = files.pop(); f; f = files.pop() ?? (await more())) {
          out++;
          try {
            const r = (await caches.match(f, { ignoreVary: true })) || (await fetch(f, { priority: "low" }));
            if (!r.ok) throw new Error(`${f}: ${r.status}`);
            const body = await r.arrayBuffer();
            bytes += body.byteLength;
            if (f.endsWith(".js"))
              for (const x of named(new TextDecoder().decode(body)))
                if (!seen.has(x)) {
                  seen.add(x);
                  files.push(x);
                }
            await box.put(f, new Response(body, { headers: { "content-type": r.headers.get("content-type") || "application/octet-stream" } }));
          } finally {
            out--;
          }
        }
      })
    );
    // (Signed out, or told to stop, while it was coming.)
    if (forgets !== from) return void (await caches.delete(name));
    await box.put(APP_PAGE, new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } }));
    // The switch: from here it's the new one, whole.
    await write({ now: release, at: Date.now(), bytes });
    await tidy(name);
  } catch {
    // Not all of it came (the signal went, the phone's full, a release went by meanwhile): what was kept before is kept still.
    if (name && name !== APP + was.now) await caches.delete(name);
  }
}

/** The last release's files, gone: but for a window that's still running on them, till the next time this is asked. */
async function tidy(name) {
  if ((await self.clients.matchAll({ type: "window" })).some((c) => apps.has(c.id))) return;
  await Promise.all((await caches.keys()).filter((k) => k.startsWith(APP) && k !== NOTE && k !== PICTURES && k !== name).map((k) => caches.delete(k)));
}

self.addEventListener("message", (event) => {
  const type = event.data && event.data.type;
  if (type === "reached") reachedAt = Date.now();
  if (type === "keep") event.waitUntil((keeping ??= keep().finally(() => (keeping = null))));
  if (type === "pictures") event.waitUntil(keepPictures(event.data.urls));
  if (type === "forget") event.waitUntil(letGo());
  // It's drawn: whatever it was handed over for before, it starts.
  if (type === "started") event.waitUntil(note().then((n) => (n.now && n.tries ? write({ now: n.now, at: n.at, bytes: n.bytes, ...(n.bad ? { bad: n.bad } : {}) }) : undefined)));
});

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
