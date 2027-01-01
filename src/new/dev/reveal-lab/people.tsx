"use client";

// The made-up people of the two drawings (money-lab, sip-lab), with their drawn faces, and everything a screen of theirs reads: no server, nobody signed in.
import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SessionProvider } from "../../session";
import { LookProvider, usePeopleLook } from "../../show/people-look";
import { ownFace } from "@/lib/faces";

export const PEOPLE = [["jo", "Jo", "#5089c9", "woman.bob.happy.smile"], ["rose", "Rose", "#e86f9a", "freckles.curls.open.grin"], ["dev", "Dev", "#f2804b", "man.quiff.glasses.smirk"], ["kim", "Kim", "#a76bb0", "older.bun.calm.smile"], ["mo", "Mo", "#8db85e", "round.cap.open.mustache"],
  // (Twelve of them, where there's a crowd.)
  ["bea", "Bea", "#e3f072", "woman.long.open.smile"], ["theo", "Theo", "#b8effe", "round.beanie.happy.grin"], ["ash", "Ash", "#c2418c", "freckles.quiff.calm.smile"], ["nia", "Nia", "#8a5bd0", "woman.afro.glasses.smile"], ["lou", "Lou", "#3f5fc0", "older.cap.calm.mustache"], ["gus", "Gus", "#4c8a58", "man.curls.happy.beard"]];
const FACES = PEOPLE.map(([id, name, colour, drawn]) => ({ userId: id, name, colour, face: ownFace(drawn), picture: null }));

export function Peopled({ ids, children }: { ids: { id: string; name: string }[]; children: ReactNode }) {
  const [client] = useState(() => {
    const c = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
    c.setQueryData(["new-design", "home"], { user: { id: "jo", ...FACES[0] }, couches: [{ id: "couch", name: "The couch", members: FACES, games: [], seasons: [] }], mates: [] });
    return c;
  });
  return (
    <QueryClientProvider client={client}>
      <SessionProvider me={{ id: "jo", name: "Jo", isSuperAdmin: false, impersonating: false } as never}><Look ids={ids}>{children}</Look></SessionProvider>
    </QueryClientProvider>
  );
}
function Look({ ids, children }: { ids: { id: string; name: string }[]; children: ReactNode }) {
  return <LookProvider look={usePeopleLook(ids)}>{children}</LookProvider>;
}
