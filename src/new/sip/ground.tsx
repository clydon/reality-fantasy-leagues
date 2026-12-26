"use client";

import { artFor } from "@/lib/sports/league-art";
import { ShowArt } from "../ui/show-bar";

/** What a night's page stands on: the show's own picture, or its sport's, gone to the ground at the foot of it. */
export type SipGround = { seasonId: string; art: string | null; name: string } | { league: string };

export function Ground({ on, height, dim = 0 }: { on: SipGround; height: number; dim?: number }) {
  const sport = "league" in on ? artFor(on.league)[0] : null;
  return (
    <span aria-hidden className="absolute inset-x-0 top-0 -z-10 block overflow-hidden" style={{ height }}>
      {"seasonId" in on ? (
        <ShowArt seasonId={`sip-${on.seasonId}`} artUrl={on.art} name={on.name} bare className="absolute inset-0 size-full" position="50% 22%" />
      ) : sport ? (
        // eslint-disable-next-line @next/next/no-img-element -- the app's own picture
        <img src={sport.src} alt="" className="absolute inset-0 size-full object-cover" style={{ objectPosition: sport.position }} />
      ) : null}
      <span className="absolute inset-0" style={{ background: `linear-gradient(180deg, rgba(8,10,16,${0.4 + dim}) 0%, rgba(8,10,16,${0.22 + dim}) 38%, rgba(8,10,16,${0.62 + dim}) 72%, var(--background) 98%)` }} />
    </span>
  );
}
