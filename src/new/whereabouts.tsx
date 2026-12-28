"use client";

import { useEffect } from "react";
import { newVisit, sayWhere } from "@/lib/say-where";

/** This visit, said once (lib/say-where.ts): mounted wherever somebody's signed in, the app itself and the pages that let them in. `id` null: nobody is, or it's an admin's hour as somebody. */
export function Whereabouts({ id, rooms }: { id: string | null; rooms: string | null }) {
  useEffect(() => {
    if (!id) return;
    void sayWhere(id, rooms);
    // An app that's never closed is still one visit after another; and as it's put away is when they were last here.
    const seen = () => void (document.visibilityState === "visible" ? sayWhere(id, rooms) : newVisit(id));
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, [id, rooms]);
  return null;
}
