"use client";

// The home lab's round 3 (docs/design-round/hub-r3-*.md): three stagings of one order (what's up, the shows, alive, a number) on the
// app's real reads, with what those reads don't send yet drawn from a file (kit.tsx Overlay). Dev only.
//   /home/lab?d=premiere|lit|lineup|feature[&news=1][&every=<ms a play>][&held=1][&weak=1]
// held: scores held, as for whoever hides them. weak: a season with no poster, and one whose poster is only its logo.
import { useEffect, useMemo, useState } from "react";
import { useReducedMotion } from "@/components/motion";
import { useSearchParams } from "next/navigation";
import { useNow } from "../../../ui/bars";
import type { HubModel } from "../data";
import { Play, STYLES, useR3, type Overlay } from "./kit";
import { Premiere } from "./premiere";
import { Lit } from "./lit";
import { Blades } from "./blades";
import { Feature } from "./feature";

const STAGES = { premiere: Premiere, lit: Lit, lineup: Blades, feature: Feature } as const;

export function Lab3({ d, model, overlay }: { d: string; model: HubModel; overlay: Overlay }) {
  const params = useSearchParams();
  const now = useNow(false);
  const still = useReducedMotion();
  const weak = params.get("weak") === "1";
  const o = useMemo(() => (weak ? { ...overlay, art: Object.fromEntries(Object.entries(overlay.art).map(([id, a]) => [id, a.key === "belowdeck" || a.key === "traitors" ? { ...a, poster: null, back: null, logo: null } : a.key === "survivor" ? { ...a, poster: "/test-art/hub-r3/survivor-season.jpg", back: "/test-art/hub-r3/survivor-season.jpg" } : a])) } : overlay), [overlay, weak]);
  const r = useR3(model, o, now, weak);
  const news = params.get("news") === "1" && !still;
  const every = Number(params.get("every") ?? 0) || null;
  // The page's pictures first, then its opening: a film never starts on a blank.
  const [go, setGo] = useState(!news);
  useEffect(() => {
    if (go) return;
    const imgs = [...document.images].slice(0, 12);
    let on = true;
    void Promise.race([Promise.all(imgs.map((i) => i.decode().catch(() => {}))), new Promise((f) => setTimeout(f, 2500))]).then(() => on && setGo(true));
    return () => {
      on = false;
    };
  }, [go]);
  if (!r) return null;
  const Stage = STAGES[d as keyof typeof STAGES] ?? Premiere;
  return (
    <>
      <style>{STYLES}</style>
      {/* The pictures are asked for at once, unseen, so the opening plays over them. */}
      {!go && (
        <div aria-hidden className="fixed size-px overflow-hidden opacity-0">
          {Object.values(overlay.art).flatMap((a) => [a.poster, a.back, a.logo]).filter(Boolean).map((u) => (
            // eslint-disable-next-line @next/next/no-img-element -- the art, warmed
            <img key={u} src={u!} alt="" />
          ))}
        </div>
      )}
      {go && (
        <Play.Provider value={news ? "news" : "still"}>
          <Stage r={r} every={every} held={params.get("held") === "1"} />
        </Play.Provider>
      )}
    </>
  );
}
