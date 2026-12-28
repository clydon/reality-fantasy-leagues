"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { APP_NOTE } from "@/lib/kept-app";
import type { Me } from "../session";
import { useOutbox } from "../outbox";
import { away, useAway, watchPhone } from "./away";
import { drawTapped } from "./tapped";
import { forgetMe, keepMe, tellWorker } from "./me";

// Mounted once in the signed-in layout: who you are is left on the phone, and the app itself is kept (public/sw.js), so it opens with no signal. Only once the page has all it asked for and has been
// quiet: nothing anybody's waiting for ever waits on it. Most of its files are the page's own, so on the phone already; a release that's the one kept asks for nothing but its name.

const QUIET_MS = 4_000;
const SETTLED_MS = 1_000;

/** The pictures on screen that have come: faces, art, logos. (The faces drawn for people are ours for good, and a moving one is nobody's to keep.) */
function pictures(): string[] {
  const out = [...document.images].filter((i) => i.complete && i.naturalWidth > 0).map((i) => i.currentSrc || i.src);
  for (const el of document.querySelectorAll<HTMLElement>("[style*='url(']")) for (const m of el.style.backgroundImage.matchAll(/url\(["']?([^"')]+)/g)) out.push(new URL(m[1], window.location.href).href);
  return out.filter((u) => /^https?:/.test(u) && !/\.gif(\?|$)|klipy|tenor|giphy/i.test(u));
}

/** `who`: as KeptReads has it; null in an admin's hour as somebody, which leaves nothing, and takes the admin's own away till they're themselves again. */
export function KeepApp({ who, me, hidden }: { who: string | null; me: Me; hidden: number | null }) {
  const qc = useQueryClient();
  useEffect(() => watchPhone(), []);
  // A pick made with no signal is yours on every page from then on, not only where it was tapped.
  const { lost } = useAway();
  const picks = useOutbox().all.filter((e) => e.kind === "pick").map((e) => e.key).join();
  useEffect(() => {
    if (lost && picks) drawTapped(qc);
  }, [lost, picks, qc]);
  const said = JSON.stringify(me);
  useEffect(() => {
    // (The kept app was told by what's kept.)
    if (away().app) return;
    if (who) keepMe(who, JSON.parse(said) as Me, hidden);
    else forgetMe();
  }, [who, said, hidden]);
  useEffect(() => {
    if (!who || process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator) || away().app) return;
    // Told to spare its data.
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    let quiet = performance.now();
    let told = false;
    const sent = new Set<string>();
    // The page's pictures, as they come into view: only new ones are said, and only once there's an app here to have them beside.
    const look = async () => {
      if (!(await caches.has(APP_NOTE).catch(() => false))) return;
      const urls = pictures().filter((u) => !sent.has(u) && sent.add(u));
      if (urls.length) tellWorker("pictures", { urls });
    };
    let looked = 0;
    const t = setInterval(() => {
      const now = performance.now();
      if (qc.isFetching() || document.visibilityState !== "visible" || document.readyState !== "complete" || away().lost) return void (quiet = now);
      if (now - quiet > SETTLED_MS && now - looked > SETTLED_MS) {
        looked = now;
        void look();
      }
      if (told || now - quiet < QUIET_MS) return;
      told = true;
      tellWorker("keep");
    }, 500);
    return () => clearInterval(t);
  }, [who, qc]);
  return null;
}
