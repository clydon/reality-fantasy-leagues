// The look round (docs/design-round/look-round-shape.md; the user, 2026-12-19: "The look however, if you think it can be improved I'm
// very open"): three replacement looks built side by side on the matchup screen and a show game's page, behind a dev-only switch, so the
// user picks one from real renders. Today's look (Lower Third) is "today". The chosen look becomes DESIGN.md and the tokens; the other
// two are taken out afterwards (no interim builds): nothing here ships to production (`LOOK_ROUND_ON` is false there).
// Pure, for the server and the browser alike.

export type LookId = "today" | "a" | "b" | "c";
export const LOOK_IDS: LookId[] = ["today", "a", "b", "c"];
export const LOOK_COOKIE = "gys_look";
export const LOOK_NAMES: Record<LookId, string> = { today: "Today", a: "Prime Time", b: "The Big Board", c: "The Pool Sheet" };

/** Development only: production always draws today's look. */
export const LOOK_ROUND_ON = process.env.NODE_ENV !== "production";

export const isLookId = (v: unknown): v is LookId => v === "today" || v === "a" || v === "b" || v === "c";

/** The look a cookie value asks for, today's when none (or in production). */
export const lookOf = (v: string | null | undefined): LookId => (LOOK_ROUND_ON && isLookId(v) ? v : "today");
