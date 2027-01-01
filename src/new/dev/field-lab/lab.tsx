"use client";

// Where the down goes on the football screen, INCOMPLETE painted on the grass, and each logo on the colour its team has tonight (BACKLOG 1122, 1123, 1124; docs/design-round/field-down-spec.md).
// A drawing: nothing in the app uses it. One real drive, over and over, with a button for each place; and by the address, one still.
//
//   ?still=<name>&down=today|flag|clock|grass[&couch=1][&held=word]     drive:<n> (the drive after its nth play), a kind (sack), or a made-up one below; ?still=pairs, every hard pair of colours
//
// Built with scripts/dev-test/field-lab-shots.js.
import { useEffect, useState } from "react";
import type { Play } from "@/lib/sports/sport";
import { SpotStrip, type Side } from "../../sports/live-strip";
import { LEAGUE } from "../../../play/sports";
import { Screen, type Down } from "./screen";
import world from "./world.json";

const W = world as unknown as { drive: { sides: Side[]; from: number; plays: Play[] }; kinds: Record<string, { sides: Side[]; plays: Play[] }>; pairs: Side[][] };
const { drive } = W;

type Spot = [down: number, distance: number, yardLine: number];
/** Two plays made up to fit: where the ball was, and what was done with it. */
function made(sides: Side[], ball: 0 | 1, was: Spot, text: string, kind: string, now: Spot, clock = "11:39"): { sides: Side[]; plays: Play[] } {
  const id = sides[ball].id;
  const play = (n: string, [down, distance, yardLine]: Spot, t: string, k: string) => ({ id: `made-${n}`, text: t, kind: k, period: 1, clock, score: {}, team: id, spot: { sport: "football", ball: id, down, distance, yardLine } }) as unknown as Play;
  return { sides, plays: [play("a", was, "", "rush"), play("b", now, text, kind)] };
}
const [NYG_DET] = W.pairs;
const S = drive.sides;
const MADE: Record<string, { sides: Side[]; plays: Play[] }> = {
  giants: made(NYG_DET, 1, [1, 10, 34], "J.Goff pass incomplete short left to A.St. Brown.", "incomplete", [2, 10, 34]),
  goal: made(S, 0, [3, 4, 4], "J.Brissett pass incomplete short right to T.McBride.", "incomplete", [4, 4, 4]),
  long: made(S, 0, [2, 15, 60], "J.Brissett sacked at ARZ 28 for -12 yards (K.White).", "sack", [3, 27, 72]),
  own: ((m) => ({ ...m, plays: [{ ...m.plays[0], team: S[1].id, spot: { ...m.plays[0].spot, ball: S[1].id } } as Play, { ...m.plays[1], team: S[1].id }] }))(made(S, 0, [4, 8, 60], "T.Morstead punts 37 yards to ARZ 3, fair catch by J.Brooks.", "punt", [1, 10, 97])),
  far: made(S, 1, [2, 2, 82], "B.Purdy pass short left to G.Kittle to ARZ 12 for 6 yards (B.Baker).", "catch", [1, 10, 88]),
  none: { sides: S, plays: [] },
};
function stillOf(name: string) {
  const n = /^drive:(\d+)$/.exec(name);
  if (n) return { sides: S, plays: drive.plays.slice(0, Number(n[1]) + 1) };
  return MADE[name] ?? W.kinds[name];
}

const PLACES: [Down, string][] = [["flag", "On the flag"], ["clock", "By the clock"], ["grass", "On the grass"]];
/** How long each play has: drawn, then a moment to look back at it from the television. */
const msOf = (p: Play | undefined) => (p?.kind === "timeout" ? 4200 : p?.kind === "punt" || p?.kind === "no-play" ? 7600 : 6400);

/** The drive, played over and over. */
export function Playing() {
  const [down, setDown] = useState<Down>("flag");
  const [i, setI] = useState(drive.from);
  const [round, setRound] = useState(0);
  const end = i >= drive.plays.length - 1;
  useEffect(() => {
    const id = window.setTimeout(() => (end ? (setI(drive.from), setRound((n) => n + 1)) : setI(i + 1)), i === drive.from ? 1800 : msOf(drive.plays[i]));
    return () => window.clearTimeout(id);
    // (A tap on another place starts the wait again: there's always time to look.)
  }, [i, end, down]);
  return (
    <Screen
      key={round}
      down={down}
      sides={S}
      plays={drive.plays.slice(0, i + 1)}
      foot={
        <div role="radiogroup" aria-label="Where the down is" className="grid flex-none grid-cols-3 gap-1 bg-black p-2">
          {PLACES.map(([id, name]) => (
            <button key={id} type="button" role="radio" aria-checked={down === id} data-place={id} onClick={() => setDown(id)} className={`nd-press h-14 rounded-[3px] text-row font-bold leading-tight focus-visible:outline-2 focus-visible:outline-foreground ${down === id ? "chosen" : "bg-foreground/[.06] text-muted-foreground"}`}>
              {name}
            </button>
          ))}
        </div>
      }
    />
  );
}

export function Lab({ q }: { q: Record<string, string> }) {
  const down = (q.down ?? "flag") as Down;
  if (q.still === "pairs")
    return (
      <div className="dark grid gap-2 bg-[#0b0a10] py-3 text-foreground" data-down={down}>
        {W.pairs.map((sides, n) => {
          const m = made(sides, (n % 2) as 0 | 1, [2, 7, 45], "J.Love up the middle for no gain.", "rush", [3, 7, n % 2 ? 40 : 58]);
          return (
            <div key={n} className="[&_.fp-head]:hidden [&_.fp-l2]:invisible [&_section]:mt-0">
              <SpotStrip league={LEAGUE} sides={sides} plays={m.plays} lines={{}} people={{}} />
            </div>
          );
        })}
      </div>
    );
  const s = q.still ? stillOf(q.still) : null;
  return (
    <div className="relative mx-auto h-[var(--lab-h,100svh)] max-h-[820px] w-full max-w-[430px] overflow-hidden">
      {s ? <Screen down={down} sides={s.sides} plays={s.plays} fans={q.still === "giants" ? { 1: [[1, "He has to catch that"], [0, "Defense showed up today"], [1, "Shake it off"]] } : undefined} couch={!!q.couch} held={q.held} /> : <Playing />}
    </div>
  );
}
