"use client";

// A player on a page that has no sheets of its own to open his card from (a matchup's leaders, a team's players): the row itself is the door.
import { useState, type ReactNode } from "react";
import { AthleteFace, type AthleteWho } from "./face";

export function AthleteDoor({ league, who, className = "", children }: { league: string; who: AthleteWho; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  // Read only once somebody asks, and kept while it slides away.
  const [asked, setAsked] = useState(false);
  return (
    <>
      <button
        type="button"
        data-door-athlete={who.id ?? who.name}
        onClick={() => {
          setAsked(true);
          setOpen(true);
        }}
        className={`nd-press text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${className}`}
      >
        {children}
      </button>
      {asked && <AthleteFace league={league} who={who} open={open} onOpenChange={setOpen} plain />}
    </>
  );
}
