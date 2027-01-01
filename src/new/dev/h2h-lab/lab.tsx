"use client";

// Head to head, a week from before the episode to the season (docs/design-round/h2h-spec.md): the design drawn from real games, with made-up people. Dev only,
// drawn as one still page with no server and no database: scripts/dev-test/lab-static.js h2h-lab; every picture: scripts/dev-test/h2h-shots.js.
//
//   ?at=page|season|somebody|tile|tonight|reveal|during   &w=six|five|bye|two|short   &ep=6   &phase=before|during|after
//   &pair=rose:kim (somebody else's)  &who=kim  &open (their starters from the start)  &settle (a tie goes to the better season)  &x=10 (three figures)
//   &long (long names)  &notset=max  &waiting=rose  &live (locks at a time, not as you watch)
import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SessionProvider } from "../../session";
import { LookProvider, usePeopleLook } from "../../show/people-look";
import { ownFace } from "@/lib/faces";
import { League, WORLDS, type Phase } from "./model";
import { During, GamePage, MatchPage, mine, Reveal, SeasonTab, Somebody, Tile, Tonight } from "./screens";

export type Q = Record<string, string | undefined>;
const COLOURS: Record<string, string> = { jo: "#5089c9", rose: "#e86f9a", dev: "#f2804b", kim: "#a76bb0", mo: "#8db85e" };
const DRAWN: Record<string, string> = { jo: "woman.bob.happy.smile", rose: "freckles.curls.open.grin", dev: "man.quiff.glasses.smirk", kim: "older.bun.calm.smile", mo: "round.cap.open.mustache" };
const FACES = Object.keys(COLOURS).map((id) => ({ userId: id, name: id, colour: COLOURS[id], face: ownFace(DRAWN[id]), picture: null }));

export function Lab({ q }: { q: Q }) {
  const [client] = useState(() => {
    const c = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
    c.setQueryData(["new-design", "home"], { user: { id: "jo", ...FACES[0] }, couches: [{ id: "couch", name: "The couch", members: FACES, games: [], seasons: [] }], mates: [] });
    return c;
  });
  return (
    <QueryClientProvider client={client}>
      <SessionProvider me={{ id: "jo", name: "Jo", isSuperAdmin: false, impersonating: false } as never}>
        <main data-lab={q.at ?? "page"} className="mx-auto min-h-screen w-full bg-background">
          <Frame q={q} />
        </main>
      </SessionProvider>
    </QueryClientProvider>
  );
}

function Frame({ q }: { q: Q }) {
  const l = new League(WORLDS[(q.w ?? "six") as keyof typeof WORLDS], { open: "open" in q, settle: "settle" in q, long: "long" in q, times: Number(q.x ?? 1), notSet: q.notset, waiting: q.waiting });
  const look = usePeopleLook(l.w.table.map((r) => ({ id: r.playerId, name: r.name })));
  const n = Number(q.ep ?? 6);
  const phase = (q.phase ?? "before") as Phase;
  const m = q.pair ? l.match(n, q.pair.split(":")[0], q.pair.split(":")[1], phase) : mine(l, n, phase);
  const locks: [string, string] = "live" in q ? ["Locks", "Wed 8:00 PM"] : ["Locks when", "you watch it"];
  const at = q.at ?? "page";
  return (
    <LookProvider look={look}>
      {at === "tile" ? <div className="px-4 pt-6"><Tile l={l} m={m} /></div> : at === "tonight" ? <Tonight m={m} /> : at === "reveal" ? <Reveal l={l} m={l.match(n, m.a.id, m.b?.id ?? null, "after")} /> : at === "during" ? <During m={m} /> : at === "season" ? <GamePage tab="Season"><SeasonTab l={l} seen={n} /></GamePage> : at === "somebody" ? <Somebody l={l} id={q.who ?? "kim"} seen={n} /> : <GamePage tab="Matchup"><MatchPage l={l} m={m} locks={locks} /></GamePage>}
    </LookProvider>
  );
}
