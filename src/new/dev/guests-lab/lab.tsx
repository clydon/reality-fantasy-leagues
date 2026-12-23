"use client";

// The guests round's lab (docs/design-round/guests-shape.md): the watch party's door from the link to the end, on a real game's plays and the
// app's own calls and points, with a made-up room. Local development only; nothing here is kept or sent.
//   /welcome/guests-lab?f=<frame>&n=4|12|25|61|100[&play=1][&k=<which call>]
//   the door        front front-new front-code front-quiet front-few front-pick root · tonight tonight-wed tonight-host find-show find-later find-none find-team mine-show · tonight · mine mine-guest mine-changed mine-tools mine-hidden · now now-quiet now-replay now-landing now-second · pub-busy pub-call pub-dead pub-joined pub-line pub-gate pub-show · front-bad front-wrong front-full front-early audience · again again-in reopens gone
//   the party   lobby said count · ask mine closed result back talk talk-inside talk-sent table
//   the host    host host-count host-play people ending line someone burst
//   a game's link   text card ask early turning behind picked picked-inside later taken solo · email mailed saved saved-solo watched right wrong season · for-one for-any
//   a draft         seat asked seated let-in full-draft beside backing
//   the end     podium night offer yes end (the whole page) [&c=0..3: which channel]
import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { Sheet } from "../../ui/sheet";
import { Landing } from "../../welcome/landing";
import { End, Offer, Podium } from "./end";
import { ShowGate, ShowRoom } from "./board";
import { Audience, Front, Gone, Now, Public, publicOf, Reopens } from "./front";
import { Lobby } from "./lobby";
import { AskPage, Card, Email, HowItWent, Invite, Mailed, Saved, Text, Watched, type Ask } from "./ask";
import { Back, Beside, HasItsPeople, LetIn, Seat, Waiting } from "./draft";
import { Play, RoomTable, type Phase } from "./play";
import { Burst, Line, People, Save, Someone } from "./sheets";
import { answersOf, lookOf, roomOf, tableAt, type Guest, type Night } from "./night";
import "./guests.css";

const CODE = "KQRM";

/** The faces the app's own parts read (the home read, data.ts): this room's, one animal each as far as they go. */
function useFacesOf(room: Guest[]) {
  const qc = useQueryClient();
  useMemo(() => {
    const you = room.find((g) => g.you)!;
    qc.setQueryData(["new-design", "home"], { user: { id: you.id, name: you.name, face: `animal:${lookOf(you.id).animal}`, colour: lookOf(you.id).colour }, couches: [{ id: "lab", name: "Lab", members: [...room.slice(0, 48).map((g) => ({ userId: g.id, name: g.name, face: `animal:${lookOf(g.id).animal}`, colour: lookOf(g.id).colour }))] }], shows: [], couchShows: [] });
    qc.setQueryDefaults(["new-design", "home"], { staleTime: Infinity });
  }, [qc, room]);
}

export function GuestsLab() {
  const q = useSearchParams();
  const night = useQuery({ queryKey: ["guests-lab"], queryFn: async () => (await fetch("/welcome/guests-lab/night")).json() as Promise<Night>, staleTime: Infinity });
  const n = Math.max(3, Number(q.get("n") ?? 61));
  const asHost = /^(host|people|someone|burst)/.test(q.get("f") ?? "");
  const room = useMemo(() => roomOf(n, asHost), [n, asHost]);
  useFacesOf(room);
  return (
    <MotionConfig reducedMotion="user">
      {night.data ? (
        <div data-ready={q.get("f") ?? "lobby"}>
          <Frame night={night.data} room={room} />
        </div>
      ) : (
        <div className="h-[100svh] bg-[#06080c]" />
      )}
    </MotionConfig>
  );
}

const ASKS = ["ask", "early", "turning", "behind", "picked", "later", "taken"];
/** The season's end for six: who won it, and where she came. */
const SEASON: [id: string, name: string, right: number][] = [["g:riley", "Riley", 4], ["g:you", "Grandma", 3], ["g:conor", "Conor", 2], ["g:joanna", "Joanna", 2], ["g:casey", "Casey", 1], ["g:sam", "Sam", 0]];

/** A game's link and a draft: one page each. */
function linkPage(f: string, film: boolean) {
  if (ASKS.includes(f)) return <AskPage way={f as Ask} film={film} />;
  switch (f) {
    case "picked-inside": return <AskPage way="picked" inside />;
    case "solo": return <AskPage way="ask" solo film={film} />;
    case "saved": return <Saved />;
    case "saved-solo": return <Saved solo />;
    case "text": return <Text />;
    case "card": return <Card big />;
    case "email": return <Email />;
    case "mailed": return <Mailed />;
    case "watched": return <Watched />;
    case "right": return <HowItWent right />;
    case "wrong": return <HowItWent right={false} />;
    case "for-one": return <Invite who="one" />;
    case "for-any": return <Invite who="any" />;
    case "season": {
      const table = SEASON.map(([who, name, n], i) => ({ who, name, you: who === "g:you", bank: n, right: n, of: 13, place: i + 1 }));
      return <div className="dark text-white"><Podium table={table} room={table.map((r) => ({ id: r.who, name: r.name, you: r.you, side: 0 as const }))} me={table[1]} film={film} what="the season" unit="right" /></div>;
    }
    case "seat": return <Seat />;
    case "asked": return <Waiting seated={false} />;
    case "seated": return <Waiting seated />;
    case "let-in": return <LetIn />;
    case "full-draft": return <HasItsPeople />;
    case "beside": return <Beside />;
    case "backing": return <Back />;
    default: return null;
  }
}

/** From the address to playing (front.tsx). */
function doorPage(f: string, film: boolean, night: Night, room: Guest[], here?: number) {
  const front = (more: Partial<Parameters<typeof Front>[0]> = {}) => <Front night={night} room={room} film={film} {...more} />;
  switch (f) {
    case "front": return front();
    case "front-new": return front({ known: false });
    case "front-code": return front({ typed: "KQRM" });
    case "front-code-new": return front({ typed: "KQRM", known: false });
    case "front-bad": return front({ typed: "KQRM", taken: true });
    case "front-wrong": return front({ typed: "KQRX" });
    case "front-full": return front({ typed: "BTRX" });
    case "front-early": return front({ typed: "WRZH" });
    case "audience": return <Audience night={night} />;
    case "front-quiet": return front({ quiet: true });
    case "front-few": return front({ few: true });
    case "root": return <>{front()}<div data-root><div className="dark bg-background px-4 pt-14 text-foreground"><h2 className="type-title gl-44 whitespace-nowrap">Or a whole season</h2><p className="gl-20 mt-3 font-semibold leading-snug">Any show or sport, with your own people, for as long as it runs.</p></div><Landing signedIn={false} /></div></>;
    case "front-pick": return front({ picking: true });
    case "tonight": return front({ at: "tonight" });
    case "tonight-wed": return front({ at: "tonight", wednesday: true });
    case "tonight-host": return front({ at: "tonight", signed: true });
    case "find-show": return front({ at: "tonight", wednesday: true, find: "surv" });
    case "find-later": return front({ at: "tonight", find: "surv" });
    case "find-none": return front({ at: "tonight", find: "yellowstone" });
    case "find-team": return front({ at: "tonight", find: "kings" });
    case "mine-show": return <Lobby night={night} room={room} name="Theo" host n={here} show />;
    case "mine": return <Lobby night={night} room={room} name="Theo" host film={film} n={here} />;
    case "mine-guest": return <Lobby night={night} room={room} name="Theo" film={film} n={here} />;
    case "mine-changed": return <Lobby night={night} room={room} name="Theo" n={here} changed show />;
    case "mine-far": return <Lobby night={night} room={room} name="Theo" n={here} far />;
    case "mine-tools": return <Lobby night={night} room={room} name="Theo" host n={here} tools />;
    case "now": return <Now night={night} n={38} film={film} />;
    case "now-landing": return <Now night={night} n={38} still="landing" />;
    case "now-quiet": return <Now night={night} n={here ?? 4} bots={7 - (here ?? 4)} />;
    case "now-replay": return <Now night={night} n={1} bots={6} replay />;
    case "now-second": return <Now night={night} n={12} still="landing" second />;
    case "pub-busy": return <Public night={night} n={50} script="busy" at={102} moment="score" film={film} />;
    case "pub-call": return <Public night={night} n={50} script="now" at={101} moment="close" asking />;
    case "pub-dead": return <Public night={night} n={3} bots={4} script="dead" at={50} moment="slow" />;
    case "pub-joined": return <Public night={night} n={31} script="joined" at={50} moment="slow" />;
    case "pub-line": return <><Public night={night} n={50} script="busy" at={102} moment="score" /><Line g={publicOf(50)[10]} open text="LEFT SIDE" /></>;
    case "pub-gate": return <ShowGate />;
    case "pub-show": return <ShowRoom night={night} room={publicOf(41)} />;
    case "again": return <Offer joined={false} start={0} again />;
    case "again-in": return <Offer joined={false} start={0} again inAlready />;
    case "reopens": return <Reopens />;
    case "gone": return <Gone />;
    default: return null;
  }
}

function Frame({ night, room }: { night: Night; room: Guest[] }) {
  const q = useSearchParams();
  const f = q.get("f") ?? "lobby";
  const film = q.get("play") === "1";
  const calls = useMemo(() => answersOf(night, room), [night, room]);
  const k = Math.min(night.calls.length - 1, Number(q.get("k") ?? 6));
  const play = (phase: Phase, more: Partial<Parameters<typeof Play>[0]> = {}) => (
    <div className="relative h-[100svh]">
      <Play night={night} room={room} calls={calls} k={k} phase={phase} code={CODE} {...more} />
    </div>
  );
  const door = doorPage(f, film, night, room, Number(q.get("here") ?? 0) || undefined);
  if (door) return door;
  const link = linkPage(f, film);
  if (link) return link;
  switch (f) {
    case "host":
    case "host-count":
      return <Lobby night={night} room={room} host pre answered counting={f === "host-count"} film={film} under={<Play night={night} room={room} calls={calls} k={0} at={1} phase="watch" host code={CODE} />} />;
    case "lobby":
    case "said":
    case "count":
      return <Lobby night={night} room={room} pre={!film} answered={f !== "lobby"} counting={f === "count"} film={film} />;
    case "call-ask":
      return play("ask");
    case "mine":
    case "closed":
    case "result":
      return play(f, { film });
    case "call":
      return play("watch", { film: true });
    case "back":
      return play("watch", { note: <p role="status" className="gl-in absolute inset-x-3 top-3 z-10 flex min-h-12 items-center rounded-[3px] bg-plate px-3.5 text-row font-semibold shadow-[var(--plate-shadow)]">You&rsquo;re back. 2 calls went by, and they cost you nothing.</p> });
    case "lost":
      return play("mine", { signal: false, note: <p role="status" className="absolute inset-x-3 bottom-3 z-10 flex min-h-14 items-center rounded-[3px] bg-plate px-3.5 py-2 text-row font-semibold leading-snug shadow-[var(--plate-shadow)]">Your answer goes the moment the signal&rsquo;s back, if the call&rsquo;s still open.</p> });
    case "talk":
    case "talk-inside":
    case "talk-sent":
      return (
        <>
          {play("watch")}
          <Save state={f === "talk" ? "both" : f === "talk-inside" ? "inside" : "sent"} title="To talk, sign in once" line="Playing doesn’t need it. Your points come with you." name="Theo" />
        </>
      );
    case "table":
      return (
        <>
          {play("watch")}
          <Sheet open onOpenChange={() => {}} title="Tonight" subtitle={`${room.length} playing, ${k} calls so far`}>
            <RoomTable rows={tableAt(calls, k)} />
          </Sheet>
        </>
      );
    case "host-play":
      return play("closed", { host: true });
    case "people":
      return (
        <>
          {play("watch", { host: true })}
          <People room={room} />
        </>
      );
    case "ending":
      return (
        <>
          {play("watch", { host: true })}
          <People room={room} ending />
        </>
      );
    case "line":
      return (
        <>
          {play("watch", { talk: "open" })}
          <Line g={room.find((g) => g.name === "Dee") ?? room[2]} />
        </>
      );
    case "someone":
      return (
        <>
          {play("watch", { host: true })}
          <Someone g={room.find((g) => g.name === "BigTuna") ?? room[2]} />
        </>
      );
    case "burst":
      return (
        <>
          {play("watch", { host: true })}
          <Burst />
        </>
      );
    case "podium":
    case "night":
    case "offer":
      return <End night={night} room={room} calls={calls} film={film} only={f} start={Number(q.get("c") ?? 0)} />;
    case "yes":
      return <End night={night} room={room} calls={calls} only="offer" joined start={Number(q.get("c") ?? 0)} />;
    default:
      return <End night={night} room={room} calls={calls} film={film} start={Number(q.get("c") ?? 0)} />;
  }
}
