"use client";

// The watch along, one screen for a show and a sport, for friends and for anybody (docs/design-round/watch-along-one-spec.md; BACKLOG 1115, 1131, 1136 to 1139, 1141, 1146, 1148, 1157).
// A drawing: nothing in the app uses it. It works, by taps, from wherever it's opened; with made-up people, a made-up night and no server.
//
//   ?at=<name of a moment in BEGIN below, one of STARTS, or doors, boards, sport, sport-12, sport-late, sport-behind, sport-away, sport-open, sport-ask, sport-paused, sport-ended, or one of GAMES below>[&go=1]     go: the clock runs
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
  // A recording: they say so after each break; twice for two they forgot; or never, till they score something somebody else has timed.
  rec: { t: at(24, 10), n: 1875, company: "alone", copy: "rec", told: [0, 1] },
  "rec-skipped": { t: at(24, 10), n: 1875, company: "alone", copy: "rec", told: [0, 1], taps: 1 },
  "rec-again": { t: at(24, 10), n: 2066, company: "alone", copy: "rec", told: [0, 1, 2], taps: 1 },
  "rec-back": { t: at(24, 10), n: 1845, company: "alone", copy: "rec", told: [0, 1], late: 30, moved: true },
  "rec-blind": { t: at(24, 10), n: 1875, company: "alone", copy: "rec", told: [0, 1], blind: true, taps: 1 },
  "where-rec": { t: at(24, 10), n: 1875, company: "alone", copy: "rec", told: [0, 1], taps: 1, open: "where" },
  "rec-forgot": { t: at(24, 10), n: 1830, company: "alone", copy: "rec", told: [0], called: at(20) },
  "rec-twice": { t: at(26, 10), n: 1830, company: "alone", copy: "rec", told: [0], taps: 2 },
  "rec-never": { t: at(29), n: 2360, company: "alone", copy: "rec", called: 0 },
  "rec-card": { t: at(29), n: 2360, company: "alone", copy: "rec", called: 0, open: "card:jelly-loblack" },
  "rec-right": { t: at(29), n: 2360, company: "alone", copy: "rec", right: true },
  "rec-hour": { t: at(44), company: "alone", copy: "rec", told: [0, 1, 2, 3, 4] },
  slow: { t: at(41, 20), company: "alone", copy: "ads" },
  // How long theirs says it is: a box that counts the ads and can't pass them; a recording with fewer than it was on with.
  "where-box": { t: at(31), n: 2700, company: "alone", copy: "ads", len: at(90), open: "where" },
  fewer: { t: at(24, 10), n: 1710, company: "alone", copy: "rec", len: at(78), told: [0, 1], taps: 1 },
  "slow-end": { t: at(64, 12), company: "alone", copy: "ads", state: "paused" },
  // Two of you, six, twelve.
  "friends-2": { t: at(41, 20), company: "friends", of: 2 },
  "friends-6": { t: at(41, 20), company: "friends", of: 6, on: ["r40-20"] },
  "friends-12": { t: at(41, 20), company: "friends", of: 12, on: ["r40-20"] },
  "asked-12": { t: at(18, 52), company: "friends", of: 12 },
  "riding-12": { t: at(36, 40), company: "friends", of: 12 },
  "who-2": { t: at(41, 20), company: "friends", of: 2, open: "who" },
  "who-6": { t: at(41, 20), company: "friends", of: 6, open: "who" },
  "who-12": { t: at(41, 20), company: "friends", of: 12, open: "who" },
  gone: { t: at(30, 12), company: "alone", left: at(24, 10) },
  asleep: { t: at(44, 10), company: "alone", left: at(24, 10), state: "away" },
  "asleep-over": { t: LENGTH, company: "alone", left: at(24, 10), state: "away" },
  put: { t: at(24, 10), company: "alone", state: "put" },
  same: { t: at(41, 20), company: "friends", open: "who", same: ["dev"] },
  "dev-paused": { t: at(41, 20), company: "friends", state: "paused", same: ["dev"], pausedBy: "dev", on: ["r40-20"] },
  "open-ended": { t: LENGTH, company: "public", state: "ended" },
};

/** Before you start, with something already there: two games, a length typed, one that doesn't go with the answer, and part way through for the second time. */
const STARTS: Record<string, Partial<Parameters<typeof Start>[0]>> = {
  start: {},
  "start-live": { airing: true, friends: true },
  "start-part": { where: true },
  "start-been": { where: true, been: at(24, 10) },
  "start-unset": { unset: "Who’s going home", friends: true },
  "start-two": { games: 2 },
  "start-two-live": { games: 2, airing: true, friends: true },
  "start-length": { first: { copy: "ads", len: at(90) } },
  "start-odd": { first: { copy: "stream", len: at(90) } },
  "start-odd-rec": { first: { copy: "rec", len: at(66) } },
};
/** A game that isn't live, for somebody who can skip the ads. Football: a break after a punt, then tapped; the half, then tapped; and a quarter of it with nothing said, then the clock tapped. Baseball: between the halves of an inning, then tapped. */
const GAMES: Record<string, Partial<Parameters<typeof Sport>[0]>> = {
  "sport-rec": { upTo: 16 },
  "sport-rec-next": { upTo: 16, taps: 1 },
  "sport-half": { upTo: 102 },
  "sport-half-next": { upTo: 102, taps: 1 },
  "sport-rec-never": { upTo: 42 },
  "sport-tv": { upTo: 42, tv: true },
  "ball-rec": { kind: "baseball", upTo: 44 },
  "ball-rec-next": { kind: "baseball", upTo: 44, taps: 1 },
  "ball-tv": { kind: "baseball", upTo: 24, tv: true },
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
      {begun ? <Show begin={{ t: 0, company: STARTS[name]?.friends ? "friends" : "alone", still: false, ...begun }} /> : STARTS[name] ? <Start {...STARTS[name]} onGo={setBegun} /> : name === "doors" ? <Doors />
        : name === "boards" ? <Boards /> : GAMES[name] ? <Sport key={name} copy="rec" still={!("go" in q)} {...GAMES[name]} /> : name.startsWith("sport") ? <Sport of={name === "sport-12" ? 12 : 3} late={name === "sport-late" ? 30 : name === "sport-behind" ? 60 : 0} moved={name === "sport-late"} open={name === "sport-open" || name === "sport-open-ask"} asking={name === "sport-ask" || name === "sport-open-ask"} state={name === "sport-paused" ? "paused" : name === "sport-ended" ? "ended" : name === "sport-away" ? "away" : "on"} />
        : <Show key={name} begin={{ ...(BEGIN[name] ?? BEGIN.first), still: !("go" in q) }} />}
    </LookProvider>
  );
}
