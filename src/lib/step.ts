import { isOurPhone } from "./own-phone";
import type { StepId } from "./steps";

// How far this visit's got, said once a step: step("lobby.join", seasonId). For any page of ours, gameyourshow.com/play's too; steps.ts has every step, and what's never kept.
//
// The visit's number is made up here, and is nobody's: it's in this tab alone (sessionStorage), tied to no account, and gone with the tab, or after half a day with nothing said. Nothing waits for it, a phone
// with no signal says nothing, and nothing that goes wrong in here reaches the page.
const KEY = "gys.visit";
const OVER = 12 * 3_600_000;

/** `show`: which season it's about, by its id, or which league ("football/nfl"). */
export function step(id: StepId, show = ""): void {
  try {
    // Whoever runs the site isn't counted, nor is a browser a program's driving.
    if (navigator.webdriver || !navigator.onLine || isOurPhone()) return;
    const now = Date.now();
    let v = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as { id: string; at: number; said: string[] } | null;
    if (!v || now - v.at > OVER) v = { id: Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join(""), at: now, said: [] };
    const what = `${id} ${show}`;
    const again = v.said.includes(what);
    sessionStorage.setItem(KEY, JSON.stringify({ id: v.id, at: now, said: again ? v.said : [...v.said, what] }));
    // (In the party's folder, the one its page may reach: scripts/server/Caddyfile.)
    if (!again) navigator.sendBeacon("/api/party/steps", new Blob([JSON.stringify({ visit: v.id, step: id, show })], { type: "application/json" }));
  } catch {
    // Storage that's shut, or an old browser: this one isn't counted.
  }
}
