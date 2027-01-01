"use client";

// Who's this? On a list where a tap on a face picks them: the i in its corner, and their card, with the button that picks in its foot. (With no i, a
// tap on a face opens the card itself.) It's a button beside the face's own, never inside it, so looking somebody up can't pick them.
import { useMemo, useState } from "react";
import { AsOfFace, type AsOf } from "./as-of-face";
import { WhoMark, type Choose } from "./card";
import type { AthleteWho } from "./face";
import type { From } from "./model";
import { SeasonFace } from "./season-face";

export function Peek({ seasonId, who, called, game, choose, small, tiny, snug, at, asOf }: { /** Taps on the face come quickly, and each one counts. */ snug?: boolean; /** On a face of 30 px. */ tiny?: boolean; /** As it was before that episode, whoever's looking: a lobby's picks. */ asOf?: AsOf; seasonId: string | null | undefined; who: AthleteWho; /** What they go by, for whoever hears the page. */ called?: string; /** The game they're being picked in: its points first. */ game?: string | null; choose?: Choose; /** On a small face, off its corner. */ small?: boolean; /** Where that face is in its row, for a row that's one button: "left-0 size-11". */ at?: string }) {
  const [open, setOpen] = useState(false);
  // Read only once somebody asks, and kept while it slides away.
  const [asked, setAsked] = useState(false);
  const from = useMemo((): From | undefined => (game ? { game } : undefined), [game]);
  if (!seasonId) return null;
  const choosing = choose && {
    ...choose,
    onChoose: () => {
      choose.onChoose?.();
      setOpen(false);
    },
  };
  const mark = (
    <WhoMark
      name={called ?? who.name}
      small={small || !!at}
      tiny={tiny}
      snug={snug}
      onOpen={() => {
        setAsked(true);
        setOpen(true);
      }}
    />
  );
  return (
    <>
      {at ? <span className={`pointer-events-none absolute top-1/2 -translate-y-1/2 [&>button]:pointer-events-auto ${at}`}>{mark}</span> : mark}
      {asked && asOf && <AsOfFace seasonId={seasonId} who={who} asOf={asOf} open={open} onOpenChange={setOpen} choose={choosing} />}
      {asked && !asOf && (
        <SeasonFace
          seasonId={seasonId}
          who={who}
          from={from}
          open={open}
          onOpenChange={setOpen}
          choose={choosing}
        />
      )}
    </>
  );
}
