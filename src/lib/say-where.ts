import { cameFrom, forgetCameFrom } from "./came-from";
import { isStandalone } from "./push-client";

// Once a visit, this phone says roughly where it is and what it's set to (server/whereabouts.ts, which has what's kept and who sees it). The place is asked of our own page at Cloudflare (rooms/src/worker.ts
// GET /where), which makes it of the connection; the phone's own location is never asked for. Nothing waits for any of it, and a phone that can't reach that page says the rest.

const KEY = "gys.where";
/** Away this long, coming back is another visit (visits.ts AWAY_MS). */
const AWAY = 60 * 60_000;

/** Whether it's a visit nobody's been told of; and it's noted that they're here. */
export function newVisit(id: string, now = Date.now()): boolean {
  let was: { id?: string; at?: number } | null = null;
  try {
    was = JSON.parse(localStorage.getItem(KEY) ?? "null");
    localStorage.setItem(KEY, JSON.stringify({ id, at: now }));
  } catch {
    // A private window: each page it opens says it again, and the server keeps one.
  }
  return was?.id !== id || !(now - (was?.at ?? 0) < AWAY);
}
const forget = () => {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nor was it kept.
  }
};

/** `rooms`: where the rooms are, or null where there are none (a development PC). */
export async function sayWhere(id: string, rooms: string | null): Promise<void> {
  if (!newVisit(id)) return;
  const from = cameFrom();
  const place = rooms ? await fetch(`${rooms}/where`, { credentials: "omit", signal: AbortSignal.timeout?.(4_000) }).then((r) => (r.ok ? r.json() : null), () => null).catch(() => null) : null;
  const body = JSON.stringify({ place, locale: navigator.language, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, app: isStandalone(), ...(from && { from }) });
  const ok = await fetch("/api/me/where", { method: "POST", keepalive: true, headers: { "content-type": "application/json" }, body }).then((r) => r.ok, () => false);
  if (ok) forgetCameFrom();
  else forget();
}
