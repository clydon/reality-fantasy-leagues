"use client";

// Start a game's wall with no server up (scripts/dev-test/wall-shots.js): the app's own Start a game, opened on what its routes answered (scripts/dev-test/wall-world.js). Nothing's kept or sent.
//   ?w=<world>            which season it's on
//   &view=covers          every cover there is instead, at the wall's size; &size=wide|head for the other two, &sport=1 for a sport's, &from=24 for the ones after the first 24 (a picture has room for no more)
//   &couch=1|12           a couch of that many in place of theirs
//   &length=next|few      as a door that asked for it opens it; &ready=<kind>: straight onto one
import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BASES } from "@/lib/game/start-gallery/index.js";
import { SPORT_BASES } from "@/lib/game/start-gallery/sports.js";
import { KIND_ORDER } from "@/lib/game/start-gallery/wall.js";
import { openStartGame, StartGameSheets } from "../../couch/start-game";
import type { CoverWorld } from "../../covers/cast";
import { Cover, COVER_H, type CoverSize } from "../../covers/cover";
import { CoverProvider } from "../../covers/parts";
import { seatsOf, useShowWorld } from "../../covers/use-world";
import type { Home, WizardOptions } from "../../data";
import type { CastStats } from "@/lib/game/cast-stats";
import { SessionProvider } from "../../session";
import { ToastHost } from "../../ui/toast";

interface World {
  seasonId: string;
  couchId: string;
  home: Home;
  wizard: WizardOptions;
  stats: CastStats;
}
const FACES = ["fox", "bear", "rabbit", "panda", "owl", "tiger-face", "frog", "koala", "lion", "monkey-face", "penguin", "mouse-face"];
/** The same season with another couch on it: as many people as asked for, the check's own page told so. */
function resized(w: World, n: number): World {
  const home = structuredClone(w.home);
  const couch = home.couches.find((c) => c.id === w.couchId)!;
  const [first] = couch.members;
  while (couch.members.length > n) couch.members.pop();
  if (!couch.members.some((m) => m.userId === home.user.id)) couch.members[0] = { ...first, userId: home.user.id, name: home.user.name };
  for (let i = couch.members.length; i < n; i++) couch.members.push({ ...first, userId: `z:${i}`, name: `Person ${i}`, face: `animal:${FACES[i % FACES.length]}`, colour: null } as never);
  const wizard = structuredClone(w.wizard);
  (wizard.wizard!.page.ctx as { couch?: number }).couch = n;
  wizard.couch = { ...wizard.couch, members: n };
  return { ...w, home, wizard };
}

const SPORT: CoverWorld = {
  sport: true, art: null, gone: [], line: 47.5, stats: ["YDS", "TD", "REC"], scores: "TD?", couch: [],
  teams: [{ abbr: "MIN", color: "4f2683" }, { abbr: "DET", color: "0076b6" }],
  people: [["4262921", "Jefferson", "4f2683"], ["4429795", "Gibbs", "0076b6"], ["4429205", "Addison", "4f2683"], ["4374302", "St. Brown", "0076b6"], ["3042519", "Jones", "4f2683"], ["3046779", "Goff", "0076b6"], ["4433970", "McCarthy", "4f2683"], ["4430027", "LaPorta", "0076b6"]].map(([id, name, colour], i) => ({ name, colour, photo: `https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/${id}.png&w=160&h=160&scale=crop`, points: 21.4 - i * 1.7 })),
};
/** Every cover, by its kind's name. */
function Covers({ w, size, sport, from }: { w: World; size: CoverSize; sport: boolean; from: number }) {
  const seats = seatsOf(w.home, w.couchId);
  const show = w.home.shows.find((s) => s.seasonId === w.seasonId);
  const own = useShowWorld({ seasonId: w.seasonId, art: show?.show.backdropUrl || show?.show.artUrl || w.wizard.artUrl, stats: w.stats, seats });
  const ids = sport ? [...SPORT_BASES.map((b) => b.id), "mk-player", "mk-most", "mk-season", "mk-wins"] : [...BASES.map((b) => b.id), "few", "draft", "own"];
  const sorted = [...new Set(ids)].sort((a, b) => (KIND_ORDER.indexOf(a) + 1 || 99) - (KIND_ORDER.indexOf(b) + 1 || 99));
  return (
    <CoverProvider value={sport ? { ...SPORT, couch: seats } : own}>
      <div className={`grid gap-1.5 p-4 ${size === "tile" ? "grid-cols-2" : "grid-cols-1"}`}>
        {(size === "tile" ? sorted : sorted.slice(from, from + 24)).map((id) => (
          <span key={id} className="block overflow-hidden rounded-[4px] bg-card">
            <span className="relative block" style={{ height: COVER_H[size] }}>
              <Cover kind={id} size={size} />
            </span>
            <b className="block px-2 py-1 text-detail">{id}</b>
          </span>
        ))}
      </div>
    </CoverProvider>
  );
}

export function Lab({ q }: { q: Record<string, string> }) {
  const [w, setW] = useState<World | null>(null);
  const [qc] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, refetchOnMount: false } } }));
  useEffect(() => {
    void fetch(`worlds/${q.w}.json`)
      .then((r) => r.json())
      .then((x: World) => {
        const at = q.couch ? resized(x, Number(q.couch)) : x;
        qc.setQueryData(["new-design", "home"], at.home);
        qc.setQueryData(["new-design", "start-wizard", at.seasonId, at.couchId, false, q.ready || !q.again ? "here" : null, null], at.wizard);
        qc.setQueryData(["new-design", "stats", at.seasonId, at.couchId, null, null], at.stats);
        qc.setQueryData(["new-design", "saved-games"], { games: [] });
        setW(at);
        if (q.view !== "covers") openStartGame({ seasonId: at.seasonId, couchId: at.couchId, length: (q.length as "next") ?? null, ready: q.ready ?? null });
      });
  }, [q, qc]);
  if (!w) return null;
  return (
    <QueryClientProvider client={qc}>
      <SessionProvider me={{ id: w.home.user.id, name: w.home.user.name, isSuperAdmin: false, viewingAs: null, impersonating: false, impersonatingUntil: null, face: null, hub: null } as never}>
        {q.view === "covers" ? <Covers w={w} size={(q.size as CoverSize) ?? "tile"} sport={!!q.sport} from={q.from ? Number(q.from) : 0} /> : <StartGameSheets />}
        <ToastHost />
      </SessionProvider>
    </QueryClientProvider>
  );
}
