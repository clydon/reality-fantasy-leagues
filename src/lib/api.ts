// The few calls to this app's own routes that aren't one screen's: who's signed in, this phone's notifications, an admin's hour as
// somebody. Every screen's reads and writes are src/new/data.ts's.

class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** The time zone this phone is in ("America/Los_Angeles"), or "" when the browser doesn't say. */
export function phoneTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {
    return "";
  }
}

async function localFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body.error || `Request failed (${res.status})`);
  }
  return res.json();
}

export interface MeResponse {
  user: { id: string; username: string; isSuperAdmin: boolean; approved: boolean };
  impersonating: boolean;
}

export const api = {
  // ?tz=: the time zone this phone is in, kept so a push says the reader's time (docs/PLAN-new-design.md step 15 part 2).
  me: () => localFetch<MeResponse>(`/api/me?tz=${encodeURIComponent(phoneTimeZone())}`),
  // Return to my account: Better Auth's stop-impersonating through the desk's route, which writes the end of an hour
  // begun on the desk in that person's History and answers where to go back to (their desk page, or null for the front
  // door; docs/PLAN-desk-parity.md part 1b).
  stopImpersonating: () => localFetch<{ back: string | null }>("/api/desk/acting", { method: "DELETE" }),
  // Web Push (src/lib/push-client.ts calls these; src/lib/server/push-core.js sends).
  registerPushSubscription: (sub: { endpoint: string; keys: { p256dh: string; auth: string }; replaces?: string; quiet?: true }) =>
    localFetch<{ ok: true; off?: true }>("/api/me/push-subscriptions", { method: "POST", body: JSON.stringify(sub) }),
  unregisterPushSubscription: (endpoint: string) =>
    localFetch<{ ok: true }>("/api/me/push-subscriptions", { method: "DELETE", body: JSON.stringify({ endpoint }) }),
};
