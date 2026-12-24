"use client";

// The face round's lab (docs/design-round/one-face.md): the card over the screen it was tapped on. The screens behind are pictures of what's live
// (scripts/dev-test/face-lab-static.js says where they come from); the card is the real component. With no server: face-lab-static.js.
//
//   ?tap=tonight|cast|episode|stat   the same face, tapped in four places
//   ?case=out|won|final|behind|watch|nobody|before|long|thirty|back|athlete|made   somebody else
//   ?choose=draft|bid|start          a face being chosen: the button in the card's foot
//   ?pick=faces|rows                 a list a tap chooses from, with its mark
//   &lead=1                          the other way round: what was tapped goes first
//   &fold=votes,stats,story          these open, &shut=1 the card not up yet
import { useState } from "react";
import { Check } from "lucide-react";
import { Face } from "../../show/parts";
import { FitName } from "../../ui/fit-line";
import { FaceCardSheet, WhoMark, type Choose } from "../../face/card";
import type { FaceCard, From } from "../../face/model";
import { athlete, cameBack, gameId, longName, onSeason, stillIn, thirty } from "./world";

export type Q = Record<string, string | undefined>;
const JELLY = "Jelly Loblack";

/** Where each face is on its picture (390 wide), and what the tap carries. */
export const TAPS: Record<string, { shot: string; box: [x: number, y: number, w: number, h: number]; from: From; says: string }> = {
  tonight: { shot: "today/tonight.png", box: [309, 420, 65, 83], from: {}, says: "Tonight" },
  cast: { shot: "today/cast.png", box: [291, 262, 84, 126], from: {}, says: "Castaways" },
  episode: { shot: "today/episode.png", box: [137, 157, 116, 318], from: { night: 8 }, says: "Episodes" },
  stat: { shot: "today/stat.png", box: [0, 120, 390, 92], from: { stat: "zeroVotesSafe" }, says: "A stat" },
};

function who(q: Q): { card: FaceCard | null; from: From; choose?: Choose } {
  if (q.tap) return { card: onSeason("mid", JELLY, TAPS[q.tap].from), from: TAPS[q.tap].from };
  const game = (name: string): From => ({ game: gameId(name) });
  switch (q.case) {
    case "game": return { card: onSeason("mid", JELLY, game("Best Ball Bash")), from: game("Best Ball Bash") };
    case "votes": return { card: onSeason("mid", JELLY, { votes: true, night: 7 }), from: { votes: true, night: 7 } };
    case "out": return { card: onSeason("mid", "Kristin Flickinger", {}), from: {} };
    case "won": return { card: onSeason("end", "Sharonda Cox", {}), from: {} };
    case "final": return { card: onSeason("end", "Eric Macksoud", {}), from: {} };
    case "behind": return { card: onSeason("sam", JELLY, {}), from: {} };
    case "watch": return { card: onSeason("casey", JELLY, {}), from: {} };
    case "nobody": return { card: onSeason("mid", "Thien An Nguyen", {}), from: {} };
    case "before": return { card: onSeason("pre", JELLY, {}), from: {} };
    case "long": return { card: longName(), from: {} };
    case "thirty": return { card: thirty({ night: 17 }), from: { night: 17 } };
    case "back": return { card: cameBack(), from: { night: 7 } };
    case "athlete": return { card: athlete(), from: {} };
    case "made": return { card: athlete({ made: true }), from: { night: q.night ? Number(q.night) : undefined } };
  }
  const chosen: Record<string, Choose> = {
    draft: { label: "Draft Jelly", note: "You’re up. Round 2, pick 7", also: { label: "Queue", on: false } },
    bid: { label: "Bid $12", note: "You have $54 left" },
    start: { label: "Start Jelly", note: "On your bench. Locks 8 PM tonight" },
    pick: { label: "Pick Jelly to stay", note: "Locks 8 PM tonight" },
    used: { label: "Used in Episode 8", note: "Back once you’ve used everybody", off: true },
  };
  return { card: onSeason("mid", JELLY, {}), from: {}, choose: chosen[q.choose ?? ""] };
}

export function FaceLab({ q }: { q: Q }) {
  const { card, from, choose } = who(q);
  const [open, setOpen] = useState(q.shut !== "1");
  if (q.pick) return <Picking kind={q.pick} />;
  const tap = q.tap ? TAPS[q.tap] : null;
  if (!card) return <p>Nobody</p>;
  return (
    <main className="relative mx-auto h-[844px] w-full max-w-[390px] overflow-hidden bg-background">
      {/* eslint-disable-next-line @next/next/no-img-element -- a picture of what's live, on this machine only */}
      <img src={tap?.shot ?? "today/tonight.png"} alt="" className="absolute inset-x-0 top-0 w-full" />
      {tap && <button type="button" data-face-tap aria-label="Jelly" onClick={() => setOpen(true)} className="absolute" style={{ left: tap.box[0], top: tap.box[1], width: tap.box[2], height: tap.box[3] }} />}
      <FaceCardSheet card={card} from={from} choose={choose} open={open} onOpenChange={setOpen} lead={q.lead === "1"} />
    </main>
  );
}

/** Two lists a tap chooses from: faces, and rows. The tap still chooses; the mark in the corner is who they are. */
function Picking({ kind }: { kind: string }) {
  const [on, setOn] = useState<string | null>("Eric Macksoud");
  const [see, setSee] = useState<string | null>(null);
  const people = stillIn();
  const used = new Set(["Devin Way", "Cristian Chavez", "Jelly Loblack", "Lewis Kelly"]);
  const card = see ? onSeason("mid", see, {}) : null;
  const seen = people.find((p) => p.name === see);
  const rows = kind === "rows";
  return (
    <main className="mx-auto min-h-[844px] w-full max-w-[390px] bg-background px-4 pt-6">
      <h1 className="type-section">{rows ? "Danny went home. Pick someone new" : "Pick who stays in Ep 9"}</h1>
      <p className="type-small mb-4 mt-2 text-muted-foreground">{rows ? "Couch Cup. By 5:40 PM tonight" : "Pool Party. Locks 8 PM tonight"}</p>
      {rows ? (
        <ul>
          {people.filter((p) => ["Maggie Nestor", "Lewis Kelly", "Thien An Nguyen", "Mike Pinsky"].includes(p.name)).map((p) => (
            <li key={p.name} className="relative flex items-center border-t border-border">
              <button type="button" data-pick={p.name} aria-pressed={on === p.name} onClick={() => setOn(p.name)} className="nd-press flex min-h-[76px] w-full items-center gap-4 py-2 text-left">
                <Face src={p.photo} name={p.first} className="size-[60px] flex-none rounded-[3px]" />
                <span className="min-w-0 flex-1">
                  <b className="type-row block">{p.first}</b>
                  <span className="type-small text-muted-foreground">{p.points} points so far</span>
                </span>
                <Ring on={on === p.name} />
              </button>
              <span className="absolute left-0 top-1/2 size-[60px] -translate-y-1/2">
                <WhoMark small name={p.first} onOpen={() => setSee(p.name)} />
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="grid grid-cols-3 gap-x-3 gap-y-4">
          {people.map((p) => {
            const no = used.has(p.name);
            return (
              <div key={p.name} className="relative">
                <button type="button" data-pick={p.name} disabled={no} aria-pressed={on === p.name} onClick={() => setOn(p.name)} className="nd-press block w-full text-left">
                  <span className={`relative block overflow-hidden rounded-[4px] ${on === p.name ? "outline-3 outline-foreground" : ""}`}>
                    <Face src={p.photo} name={p.first} out={no} className={`aspect-square w-full ${no ? "opacity-45" : ""}`} />
                    {on === p.name && (
                      <span className="absolute bottom-1.5 left-1.5">
                        <Ring on />
                      </span>
                    )}
                  </span>
                  <span className="type-row mt-1 block font-bold">
                    <FitName px={15}>{p.first}</FitName>
                  </span>
                  {no && <span className="type-small block leading-tight text-muted-foreground">Used</span>}
                </button>
                <WhoMark name={p.first} onOpen={() => setSee(p.name)} />
              </div>
            );
          })}
        </div>
      )}
      {card && seen && (
        <FaceCardSheet
          card={card}
          open={!!see}
          onOpenChange={(o) => !o && setSee(null)}
          choose={used.has(seen.name) && !rows ? { label: "Used already", note: "Back once you’ve used everybody", off: true } : { label: on === seen.name ? `${seen.first} is your pick` : `Pick ${seen.first}`, off: on === seen.name, onChoose: () => (setOn(seen.name), setSee(null)) }}
        />
      )}
    </main>
  );
}

const Ring = ({ on }: { on: boolean }) => (
  <span aria-hidden className={`grid size-7 flex-none place-items-center rounded-full ${on ? "bg-good text-good-foreground" : "border-2 border-edge"}`}>
    {on && <Check className="size-4" strokeWidth={3} />}
  </span>
);
