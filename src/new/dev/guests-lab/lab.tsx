"use client";

// The guests round's lab (docs/design-round/guests-shape.md): the watch party's door from the link to the end, on a real game's plays and the
// app's own calls and points, with a made-up room. Local development only; nothing here is kept or sent.
//   /welcome/guests-lab?f=<frame>&n=4|12|25|61|100[&play=1][&k=<which call>]
//   the party   name bad account slow late full lobby said count · ask mine closed result back talk talk-inside talk-sent table
//   the host    make make-any host host-count host-play people someone burst big
//   the end     podium night offer yes end (the whole page) [&c=0..3: which channel]
import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { Sheet } from "../../ui/sheet";
import { End } from "./end";
import { Party, type Way } from "./party";
import { Fields } from "./room";
import { Play, RoomTable, type Phase } from "./play";
import { Big, Burst, Make, People, Save, Someone } from "./sheets";
import { answersOf, lookOf, roomOf, tableAt, type Guest, type Night } from "./night";
import { QR } from "./qr";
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
  const asHost = /^(host|people|someone|burst|big)/.test(q.get("f") ?? "");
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

const WAYS: Record<string, Way> = { name: "name", bad: "bad", account: "account", slow: "slow", late: "late", full: "full", lobby: "lobby", said: "said", count: "count" };

function Frame({ night, room }: { night: Night; room: Guest[] }) {
  const q = useSearchParams();
  const f = q.get("f") ?? "lobby";
  const film = q.get("play") === "1";
  const calls = useMemo(() => answersOf(night, room), [night, room]);
  const k = Math.min(night.calls.length - 1, Number(q.get("k") ?? 6));
  const named = room.length <= 12;
  const play = (phase: Phase, more: Partial<Parameters<typeof Play>[0]> = {}) => (
    <div className="relative h-[100svh]">
      <Play night={night} room={room} calls={calls} k={k} phase={phase} {...more} />
    </div>
  );
  if (WAYS[f]) return <Party night={night} room={room} way={WAYS[f]} film={film} named={named} code={CODE} under={<Play night={night} room={room} calls={calls} k={0} at={1} phase="watch" />} />;
  switch (f) {
    case "host":
    case "host-count":
      return <Party night={night} room={room} way={f === "host" ? "said" : "count"} host film={film} named={named} code={CODE} under={<Play night={night} room={room} calls={calls} k={0} at={1} phase="watch" host />} />;
    case "ask":
    case "mine":
    case "closed":
    case "result":
      return play(f, { film });
    case "call":
      return play("watch", { film: true });
    case "back":
      return play("watch", { note: <p role="status" className="gl-in absolute inset-x-3 top-3 z-10 flex min-h-12 items-center rounded-[3px] bg-plate px-3.5 text-row font-semibold shadow-[var(--plate-shadow)]">You&rsquo;re back. 2 calls went by.</p> });
    case "talk":
    case "talk-inside":
    case "talk-sent":
      return (
        <>
          {play("watch")}
          <Save state={f === "talk" ? "both" : f === "talk-inside" ? "inside" : "sent"} title="Save your name to talk" line="Everyone can play. Talking takes a name that’s yours." name="Theo" />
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
    case "make":
    case "make-any":
      return (
        <>
          <div className="relative h-[100svh] opacity-60">
            <Fields sides={night.sides} />
          </div>
          <Make who={f === "make" ? "friends" : "anyone"} />
        </>
      );
    case "people":
      return (
        <>
          {play("watch", { host: true })}
          <People room={room} />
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
    case "big":
      return <Big sides={night.sides} room={room} code={CODE} qr={QR} />;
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
