"use client";

// The guests lab's frames round a show's night (glass-lab.tsx has the night itself): which episode, whose TV is where, and a member's own games in a
// party. &n: how many; &play=1: the film. Local development only.
//   sh-gate sh-gate-known sh-late-gate · sh-line sh-line-set sh-press · sh-clock sh-paused sh-people · sh-late sh-back · sh-draft sh-draft-full
//   my-first my-room my-covered my-lineup my-boot my-sport my-sport-room · rd-panel rd-host
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { NightSheet } from "./people";
import { Play } from "./play";
import { answersOf, tableAt, type Guest, type Night } from "./night";
import { behindOf, type SeasonFile } from "./show";
import { GlassNight, leaning, Score, standings, type NightProps, type Said } from "./glass-night";
import type { NightFile } from "./glass-parts";
import { BackCard, BehindCard, CastDraft, ClockSheet, Gate, LateCard, LateGate, PressPlay, RedditPanel, RedditWord, StartingLine, YoursCard } from "./show-door";
import { leaguesOn, scoreItOf, SportYours, Yours } from "./show-yours";

export const isShowFrame = (f: string) => /^(sh|my|rd)-/.test(f);
const THIS = { show: "Survivor", ep: 12 };
const MINE: Record<string, string> = { Reward: "Eric", Immunity: "Mike", "Voted out": "Thien", Idol: "No" };

export function ShowFrame({ at, film, night, room, k }: { at: string; film: boolean; night: Night; room: Guest[]; k: number }) {
  const draft = at.startsWith("sh-draft");
  const url = draft ? `/welcome/guests-lab/season?ep=${at === "sh-draft-full" ? 1 : 10}` : "/welcome/guests-lab/glass?k=survivor-51-12";
  const file = useQuery({ queryKey: ["guests-lab-show", url], queryFn: async () => (await fetch(url)).json() as Promise<unknown>, staleTime: Infinity });
  return file.data ? (
    <div data-show-ready={at}>
      {draft ? <CastDraft f={file.data as SeasonFile} room={room} picked={at === "sh-draft" ? ["Savannah", "Sophie"] : undefined} /> : <Frame at={at} film={film} f={file.data as NightFile} night={night} room={room} k={k} />}
    </div>
  ) : (
    <div className="h-[100svh] bg-[#06080c]" />
  );
}

function Frame({ at, film, f, night, room, k }: { at: string; film: boolean; f: NightFile; night: Night; room: Guest[]; k: number }) {
  const id = (label: string) => f.tiles.find((t) => t.label === label)!.id;
  const by = ["Priya", "Mo"].map((n) => room.find((g) => g.name === n)!.id);
  const marks: Said[] = [
    { tile: id("Reward"), at: 31.17, who: ["Jelly"], by },
    { tile: id("Immunity"), at: 59.58, who: ["Mike"], by },
    { tile: id("Voted out"), at: 86.17, who: ["Thien"], by },
  ];
  const picks = useMemo(() => leaning(f, room, { "g:you": Object.fromEntries(f.tiles.map((t) => [t.id, [{ a: MINE[t.label], at: 0 }]])) }), [f, room]);
  const play = (p: Partial<NightProps> & { at: number }) => (
    <div className="relative h-[100svh]">
      <GlassNight f={f} room={room} marks={marks} picks={picks} art="/test-art/guests/survivor-back.jpg" talk={[[2.2, "Sam", "Snacks are out"], [31.4, "Mo", "Called it"], [45.1, "Priya", "They’re all coming for Mike"], [59.72, "Priya", "MIKE"], [59.8, "Mo", "Well now what"]]} {...p} />
    </div>
  );
  const mine = (when: number, start: string, scored = false) => <Mine f={f} room={room} marks={marks} picks={picks} at={when} start={start} scored={scored} />;
  switch (at) {
    case "sh-gate": return <Gate f={THIS} />;
    case "sh-gate-known": return <Gate f={THIS} known={9} />;
    case "sh-late-gate": return <LateGate f={THIS} />;
    case "sh-line": return <StartingLine f={THIS} room={room} film={film} />;
    case "sh-line-set": return <StartingLine f={THIS} room={room} tapped />;
    case "sh-press": return <PressPlay f={THIS} room={room} film={film} />;
    case "sh-paused": return play({ at: 40, behind: 190, paused: true, card: <BehindCard /> });
    case "sh-clock": return <>{play({ at: 58.95, behind: 40 })}<ClockSheet at={58.95 * 60} behind={40} /></>;
    case "sh-people": return <>{play({ at: 58.95, behind: 40 })}<ShowPeople night={night} room={room} k={k} /></>;
    case "sh-late": return play({ at: 40, picks: { ...picks, "g:you": {} }, card: <LateCard /> });
    case "sh-back": return play({ at: 63, card: <BackCard went="Immunity" /> });
    // Yours, in a party.
    case "my-first": return play({ at: 4, reddit: <RedditWord amount="off" />, yours: mine(4, "room"), card: <YoursCard /> });
    case "my-room": return play({ at: 45.4, reddit: <RedditWord amount="off" />, yours: mine(45.4, "room") });
    case "my-covered": return play({ at: 45.4 });
    case "my-lineup": return play({ at: 63, reddit: <RedditWord amount="off" />, yours: mine(63, "lab-lineup", true) });
    case "my-boot": return play({ at: 59.62, reddit: <RedditWord amount="off" />, plate: { is: "said", id: id("Immunity") }, yours: mine(59.62, "lab-lineup") });
    case "my-sport":
    case "my-sport-room": return <SportMember night={night} room={room} k={k} start={at === "my-sport" ? "lab-dynasty" : "room"} />;
    case "rd-panel":
    case "rd-host": return play({ at: 45.4, reddit: <RedditWord amount="a few" />, yours: at === "rd-panel" ? mine(45.4, "room") : undefined, panel: <RedditPanel host={at === "rd-host"} /> });
    default: return null;
  }
}

/** Your leagues, and the room you're in, pinned at the end. */
function Mine({ f, room, marks, picks, at, start, scored }: { f: NightFile; room: Guest[]; marks: Said[]; picks: NightProps["picks"]; at: number; start: string; scored: boolean }) {
  const rows = standings(f, room, marks, picks, at);
  const me = rows.find((r) => r.g.you)!;
  const [sc] = useState(() => scoreItOf(f));
  return <Yours games={leaguesOn(f, scored, false)} sc={sc} ep={f.ep} score={<Score me={me} lead={rows[0]} n={room.length} />} points={me.points} place={me.points ? me.place : null} n={room.length} start={start} />;
}

function SportMember({ night, room, k, start }: { night: Night; room: Guest[]; k: number; start: string }) {
  const calls = useMemo(() => answersOf(night, room), [night, room]);
  const table = tableAt(calls, k);
  const you = room.find((g) => g.you)!;
  return (
    <div className="relative h-[100svh]">
      <Play night={night} room={room} calls={calls} k={k} phase="watch" code="KQRM" yours={<div className="mt-2 flex-none"><SportYours night={night} you={you} me={table.find((r) => r.you) ?? null} lead={table[0]} n={room.length} start={start} at={night.calls[k].i} /></div>} />
    </div>
  );
}

/** Who's here on a show: the same list, with how far behind anybody's TV is. */
function ShowPeople({ night, room, k }: { night: Night; room: Guest[]; k: number }) {
  const calls = useMemo(() => answersOf(night, room), [night, room]);
  const behind = useMemo(() => behindOf(room), [room]);
  return <NightSheet open onClose={() => {}} tab="here" night={night} room={room} calls={calls} k={k} behind={behind} />;
}
