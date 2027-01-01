"use client";

import { useMemo } from "react";
import { useProfile } from "../data";
import { nameCover, type NameCover } from "./name-cover";

// Reddit's comments as you've chosen to read them, wherever they're shown (a sport's live view, a show's watch along, Home).

/** Swearing masked (on by default: BACKLOG 277), its first letter kept: "f•••". */
const SWEARS = /\b(motherf\w*|f+u+c+k+\w*|sh+i+t+\w*|bitch\w*|cunts?|assholes?|dickheads?|bastards?|piss(ed)?)\b/gi;
export const masked = (t: string) => t.replace(SWEARS, (w) => w[0] + "•".repeat(Math.max(1, w.length - 1)));

const asWritten = (t: string) => t;
/** Reddit's text as you've chosen to see it: swearing masked (the default), or as written (Profile.redditSwearing, migration 0463). */
export function useRedditText(): (t: string) => string {
  const shown = useProfile().data?.redditSwearing === true;
  return shown ? asWritten : masked;
}

/** Names covered in Reddit's comments when you've chosen it (Settings: Hide names in Reddit comments, Profile.redditNamesHidden,
 *  migration 0485): the cast's or the game's players' (`names`); null shows them as written. */
export function useNameCover(names: string[]): NameCover | null {
  const on = useProfile().data?.redditNamesHidden === true;
  const key = on ? names.join("|") : "";
  return useMemo(() => (key ? nameCover(key.split("|")) : null), [key]);
}

/** A sport's players as Reddit names them: by surname (the user, 2026-12-20), a suffix left off ("Jr.", "III"). */
export const surnames = (names: string[]) => names.map((n) => n.replace(/\s+(jr\.?|sr\.?|ii|iii|iv|v)$/i, "").trim().split(/\s+/).pop() ?? "").filter((x) => x.length > 2);
