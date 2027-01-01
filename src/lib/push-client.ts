"use client";

import { api } from "@/lib/api";

// Browser-side half of Web Push. The server half (push-core.js) sends; this is what gets a device
// subscribed in the first place. Every function here is safe to call from any browser, including
// ones with no push support at all -- isPushSupported() is the one callers must check first.

export function isPushSupported(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

export function notificationPermission(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

// True once the app is running as an installed PWA, not a browser tab -- iOS has no
// `display-mode` media feature pre-16.4 (hence the `navigator.standalone` fallback), Android/
// desktop Chrome do.
export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function isIOS(): boolean {
  if (typeof window === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !("MSStream" in window);
}

// PushManager wants the VAPID public key as a raw Uint8Array, not the base64url string it's
// handed out as. Direct port of the conversion Next's own PWA guide uses.
function urlBase64ToUint8Array(base64String: string): BufferSource {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const output = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) output[i] = rawData.charCodeAt(i);
  // TS's DOM lib pins ArrayBufferView's buffer to plain ArrayBuffer, which a freshly-constructed
  // Uint8Array's `.buffer` isn't statically typed as (it's ArrayBufferLike). It always IS one at
  // runtime for a `new Uint8Array(n)`; this cast just tells the type checker that.
  return output as BufferSource;
}

/** Today's public key; "" where notifications aren't set up. */
const todaysKey = () => process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";

/** Whether this phone's sign-up was made with today's key. One made with another is refused at every send, for good, though the
 *  browser still says it's there. A browser that won't say which key it was: taken as fine. */
export function madeWithTodaysKey(sub: PushSubscription, publicKey = todaysKey()): boolean {
  const with_ = sub.options?.applicationServerKey;
  if (!publicKey || !with_) return true;
  const was = new Uint8Array(with_);
  const now = urlBase64ToUint8Array(publicKey) as Uint8Array;
  return was.length === now.length && was.every((b, i) => b === now[i]);
}

// A sign-up let go and not yet made again: kept on the phone until the server has the new one, so an open cut short (no signal, the
// app put away) is finished by the next, and turning notifications off ends it.
const RENEWING = "gys.push.renewing";
type Renewing = { id: string; from: string };
let unkept: Renewing | null = null;
function renewing(): Renewing | null {
  try {
    return JSON.parse(localStorage.getItem(RENEWING) ?? "null") ?? unkept;
  } catch {
    return unkept;
  }
}
function keepRenewing(x: Renewing | null) {
  unkept = x;
  try {
    if (x) localStorage.setItem(RENEWING, JSON.stringify(x));
    else localStorage.removeItem(RENEWING);
  } catch {
    // Not kept past this open, which has to finish it.
  }
}

function signUp(registration: ServiceWorkerRegistration, publicKey: string) {
  return registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) });
}

/** The server's told of this phone's sign-up; `replaces`, the one it takes the place of. `quiet`: nobody asked just now, so a phone
 *  turned off from another one stays off (`off`). */
async function tellServer(sub: PushSubscription, more: { replaces?: string; quiet?: true } = {}) {
  const json = sub.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) throw new Error("Couldn't read the new subscription.");
  return api.registerPushSubscription({ endpoint: json.endpoint, keys: { p256dh: json.keys.p256dh, auth: json.keys.auth }, ...more });
}

let renewal: Promise<void> | null = null;

/**
 * This phone's sign-up made again, if it was made with a key we no longer have (note 1084: the keys changed with the server on December
 * 17, and every phone from before was refused at every send while its switch said on). Once an open, whoever asks; no prompt, and
 * nothing for a phone that isn't signed up. Never throws. Not to be called in an admin's hour as somebody.
 */
export function renewPushOnThisDevice(userId: string): Promise<void> {
  return (renewal ??= renew(userId).catch(() => {}));
}

async function renew(userId: string): Promise<void> {
  const publicKey = todaysKey();
  if (!isPushSupported() || !publicKey || Notification.permission !== "granted") return;
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) return;
  let sub = await registration.pushManager.getSubscription();
  let begun = renewing();
  if (begun && begun.id !== userId) {
    keepRenewing(null);
    begun = null;
  }
  const old = !!sub && !madeWithTodaysKey(sub);
  if (!old && !begun) return;
  // With no signal the old one's no worse than none.
  if (navigator.onLine === false) return;
  const from = old ? sub!.endpoint : begun!.from;
  keepRenewing({ id: userId, from });
  if (old) {
    await sub!.unsubscribe();
    sub = null;
  }
  sub ??= await signUp(registration, publicKey);
  // Turned off, or signed out, while it was being made.
  if (!renewing()) return void (await sub.unsubscribe());
  const { off } = await tellServer(sub, { replaces: from, quiet: true });
  if (off) await sub.unsubscribe();
  keepRenewing(null);
}

/** What's waited for before this phone's state is read or changed: the renewal under way, but never for long. */
const settled = () => Promise.race([renewal, new Promise<void>((r) => setTimeout(r, 5000))]);

/**
 * Subscribes this device and registers it with the server. The permission prompt only appears
 * from within a user gesture (a click handler), never on page load -- callers must call this
 * directly from one, not from a useEffect.
 *
 * Throws with a message safe to show the user (permission denied, unsupported, misconfigured).
 */
export async function enablePushOnThisDevice(): Promise<void> {
  if (!isPushSupported()) throw new Error("This browser doesn't support notifications.");
  const publicKey = todaysKey();
  if (!publicKey) throw new Error("Notifications aren't configured on this server yet.");

  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("Notification permission was not granted.");

  // The root layout registers the worker in production builds only; turning notifications on registers it if it isn't
  // (a dev server, or the very first visit before the registrar ran), rather than waiting for one that never comes.
  if (!(await navigator.serviceWorker.getRegistration())) await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  const registration = await navigator.serviceWorker.ready;
  await settled();
  let sub = await registration.pushManager.getSubscription();
  let replaces = renewing()?.from;
  if (sub && !madeWithTodaysKey(sub)) {
    replaces = sub.endpoint;
    await sub.unsubscribe();
    sub = null;
  }
  sub ??= await signUp(registration, publicKey);
  await tellServer(sub, replaces ? { replaces } : {});
  keepRenewing(null);
}

/** Unsubscribes this device and tells the server to forget it. Safe to call with nothing to undo. */
export async function disablePushOnThisDevice(): Promise<void> {
  if (!isPushSupported()) return;
  keepRenewing(null);
  const registration = await navigator.serviceWorker.getRegistration();
  const sub = await registration?.pushManager.getSubscription();
  if (!sub) return;
  const endpoint = sub.endpoint;
  await sub.unsubscribe();
  await api.unregisterPushSubscription(endpoint);
}

/** Whether THIS device has a push subscription that works: there, made with today's key, and the server told of it. */
export async function isThisDeviceSubscribed(): Promise<boolean> {
  if (!isPushSupported()) return false;
  const registration = await navigator.serviceWorker.getRegistration();
  const sub = await registration?.pushManager.getSubscription();
  return !!sub && madeWithTodaysKey(sub) && !renewing();
}
