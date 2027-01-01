"use client";

// The watch along, one screen for a show and a sport, for friends and for anybody (docs/design-round/watch-along-one-spec.md; BACKLOG 1115, 1131, 1136 to 1139, 1141, 1146, 1148, 1157).
// A drawing: nothing in the app uses it. It works, by taps, from wherever it's opened; with made-up people, a made-up night and no server.
//
//   ?at=<name of a moment in BEGIN below, or start, start-live, start-part, doors, boards, sport, sport-late, sport-behind, sport-rec, sport-half, sport-tv, sport-away, sport-open, sport-ask, sport-paused, sport-ended>[&go=1]     go: the clock runs
//
// Every picture: scripts/dev-test/watch-lab-shots.js.
import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ownFace } from "@/lib/faces";
import { SessionProvider } from "../../session";
import { LookProvider, usePeopleLook } from "../../show/people-look";
import { Doors, Show, Start, type Begin } from "./show";
import { Boards, Sport } from "./sport";
import { at, LENGTH, PEOPLE } from "./world";

const FACES = Object.entries(PEOPLE).map(([id, p]) => ({ userId: id, name: p.name, colour: p.colour, face: ownFace(p.face), picture: null }));
/** The evening, a moment at a time. */
export const BEGIN: Record<string, Begin> = {
  first: { t: at(1, 52), company: "alone" },
  ask: { t: at(18, 34), company: "alone", asking: true },
  asked: { t: at(18, 52), company: "alone" },
  guess: { t: at(33, 8), company: "alone", asking: true },
  riding: { t: at(36, 40), company: "alone" },
  card: { t: at(38, 14), company: "alone", called: at(38), open: "card:jelly-loblack" },
  scored: { t: at(38, 26), company: "alone", fresh: true },
  name: { t: at(38, 20), company: "alone", called: at(38), typed: "Jelly", keys: true },
  phrase: { t: at(38, 20), company: "alone", called: at(38), typed: "jelly won imm", keys: true },
  any: { t: at(24, 16), company: "alone", called: at(24), open: "any" },
  them: { t: at(24, 16), company: "alone", called: at(24), open: "them" },
  now: { t: at(41, 20), company: "alone", you: [[at(40, 10), "I did not see that coming"]], on: ["r40-20"] },
  back: { t: at(41, 20), company: "friends", from: 330 },
  games: { t: at(41, 20), company: "alone", open: "games" },
  where: { t: at(41, 20), company: "alone", open: "where" },
  paused: { t: at(41, 20), company: "alone" , state: "paused", you: [[at(40, 10), "I did not see that coming"]], on: ["r40-20"] },
  "paused-late": { t: at(65, 53), company: "alone", state: "paused" },
  ended: { t: LENGTH, company: "alone", state: "ended" },
  friends: { t: at(41, 20), company: "friends", on: ["r40-20"] },
  "friends-first": { t: at(4, 40), company: "friends" },
  "friends-ask": { t: at(18, 34), company: "friends", asking: true },
  "friends-asked": { t: at(19, 30), company: "friends" },
  too: { t: at(38, 40), company: "friends", called: at(38) },
  who: { t: at(41, 20), company: "friends", open: "who" },
  "friends-paused": { t: at(41, 20), company: "friends", state: "paused", on: ["r40-20"] },
  "friends-ended": { t: LENGTH, company: "friends", state: "ended" },
  open: { t: at(41, 20), company: "public" },
  // The clock's evenings.
  late: { t: at(40, 50), company: "alone", late: 30, moved: true },
  live: { t: at(28, 40), company: "friends", copy: "live" },
  "live-moved": { t: at(28, 40), company: "friends", copy: "live", late: 30, moved: true },
  "live-late": { t: at(28, 40), company: "friends", copy: "live", late: 30 },
  "where-live": { t: at(28, 40), company: "friends", copy: "live", late: 30, open: "where" },
  rec: { t: at(24, 10), company: "alone", copy: "rec" },
  ads: { t: at(24, 10), company: "alone", copy: "rec", state: "ads" },
  "ads-past": { t: at(24, 13), company: "alone", copy: "rec", past: true },
  gone: { t: at(30, 12), company: "alone", left: at(24, 10) },
  asleep: { t: at(44, 10), company: "alone", left: at(24, 10), state: "away" },
  "asleep-over": { t: LENGTH, company: "alone", left: at(24, 10), state: "away" },
  put: { t: at(24, 10), company: "alone", state: "put" },
  same: { t: at(41, 20), company: "friends", open: "who", same: ["dev"] },
  "dev-paused": { t: at(41, 20), company: "friends", state: "paused", same: ["dev"], pausedBy: "dev", on: ["r40-20"] },
  "open-ended": { t: LENGTH, company: "public", state: "ended" },
};

export function Lab({ q: asked }: { q: Record<string, string> }) {
  // A page that's sent to somebody has no address of its own to say which.
  const q = (window as unknown as { __AT?: Record<string, string> }).__AT ?? asked;
  const [client] = useState(() => {
    const c = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
    c.setQueryData(["new-design", "home"], { user: { id: "jo", ...FACES[0] }, couches: [{ id: "couch", name: "The couch", members: FACES, games: [], seasons: [] }], mates: [] });
    return c;
  });
  return (
    <QueryClientProvider client={client}>
      <SessionProvider me={{ id: "jo", name: "Jo", isSuperAdmin: false, impersonating: false } as never}>
        <main data-lab={q.at ?? "first"} className="relative mx-auto h-dvh w-full overflow-hidden bg-background">
          <Faced q={q} />
        </main>
      </SessionProvider>
    </QueryClientProvider>
  );
}
function Faced({ q }: { q: Record<string, string> }) {
  const look = usePeopleLook(FACES.map((f) => ({ id: f.userId, name: f.name })));
  const name = q.at ?? "first";
  const [begun, setBegun] = useState<Partial<Begin> | null>(null);
  return (
    <LookProvider look={look}>
      {begun ? <Show begin={{ t: 0, company: name === "start-live" ? "friends" : "alone", still: false, ...begun }} /> : name === "start" || name === "start-live" || name === "start-part" ? <Start airing={name === "start-live"} friends={name === "start-live"} where={name === "start-part"} onGo={setBegun} /> : name === "start-unset" ? <Start unset="Who’s going home" friends /> : name === "doors" ? <Doors />
        : name === "boards" ? <Boards /> : name.startsWith("sport") ? <Sport copy={/-(rec|half|tv)$/.test(name) ? "rec" : "live"} late={name === "sport-late" ? 30 : name === "sport-behind" ? 60 : 0} moved={name === "sport-late"} tv={name === "sport-tv"} open={name === "sport-open" || name === "sport-open-ask"} asking={name === "sport-ask" || name === "sport-open-ask"} state={name === "sport-paused" ? "paused" : name === "sport-ended" ? "ended" : name === "sport-half" ? "half" : name === "sport-away" ? "away" : "on"} />
        : <Show key={name} begin={{ ...(BEGIN[name] ?? BEGIN.first), still: !("go" in q) }} />}
    </LookProvider>
  );
}
