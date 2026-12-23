import type { NextResponse } from "next/server";
import { UI_COOKIE } from "@/new/routes";

// Which design an account opens on: this one, for everybody (the user, 2026-12-23: the way back to the older design is retired, before its
// pages go). user_settings.ui (0108) may still say "classic" on an old row; nothing here reads it any more. The `gys_ui` cookie lets a
// signed-in "/" go to /home without a query or a render (next.config.ts redirects); GET /api/me and /api/me/settings write it.

export type UiChoice = "new";
export { UI_COOKIE };

/** The one design there is, in the answers that say which. */
export const UI: UiChoice = "new";

/** This device's cookie, so its next "/" goes straight to /home. */
export function withUiCookie<T extends NextResponse>(res: T): T {
  res.cookies.set(UI_COOKIE, "new", {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 400 * 24 * 60 * 60,
  });
  return res;
}
