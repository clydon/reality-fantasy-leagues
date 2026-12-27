"use client";

import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import type { GifHit } from "@/lib/server/gifs";

/** The GIF picker's own drawing, whoever does the asking (the app's: gif-sheet.tsx; a private room's: play/room/gif-sheet.tsx): a search, what's featured till there's one, and a grid to tap.
 *  `ask` throws in the words to say. It asks only while `active` (its sheet is open). */
export function GifGrid({ active, ask, onPick, placeholder = "Search GIFs", initial = "" }: { active: boolean; ask: (q: string) => Promise<GifHit[]>; onPick: (g: GifHit) => void; placeholder?: string; /** A search to start on (the victory lap's "Giants win"). */ initial?: string }) {
  const [q, setQ] = useState(initial);
  const [asked, setAsked] = useState<string | null>(null);
  const [hits, setHits] = useState<GifHit[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const asks = useRef(ask);
  useEffect(() => {
    asks.current = ask;
  });
  useEffect(() => {
    if (!active) return;
    const words = q.trim();
    // (The last search's answer is the one that stands, whichever's in first.)
    let on = true;
    const t = setTimeout(
      () => {
        setAsked(words);
        asks.current(words).then(
          (r) => on && (setHits(r), setError(null)),
          (e) => on && setError((e as Error).message)
        );
      },
      words ? 350 : 0
    );
    return () => {
      on = false;
      clearTimeout(t);
    };
  }, [active, q]);
  return (
    <>
      <label className="flex h-12 items-center gap-2 rounded-[3px] border border-input bg-background px-3">
        <Search className="size-4 text-muted-foreground" aria-hidden />
        <input data-gif-search value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} aria-label="Search GIFs" autoComplete="off" style={{ fontSize: 16 }} className="min-w-0 flex-1 bg-transparent outline-0" />
      </label>
      {error ? (
        <p role="status" className="py-6 text-center text-body-small text-muted-foreground">{error}</p>
      ) : !hits ? (
        <div aria-busy className="mt-3 h-48 animate-pulse rounded-[3px] bg-secondary" />
      ) : !hits.length ? (
        <p className="py-6 text-center text-body-small text-muted-foreground">No GIFs for &ldquo;{asked}&rdquo;</p>
      ) : (
        <div data-gif-grid className="mt-3 grid grid-cols-3 gap-1.5">
          {hits.map((g) => (
            <button key={g.id} type="button" data-gif={g.id} onClick={() => onPick(g)} className="nd-press overflow-hidden rounded-[3px] bg-secondary focus-visible:outline-2 focus-visible:outline-foreground">
              {/* eslint-disable-next-line @next/next/no-img-element -- KLIPY's own picture */}
              <img src={g.preview} alt={g.title || "GIF"} className="aspect-[4/3] size-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      )}
      <p className="mt-2.5 text-center text-badge font-semibold text-muted-foreground">Powered by KLIPY</p>
    </>
  );
}
