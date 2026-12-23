"use client";

// The Scoring round's lab (docs/design-round/scoring-spec.md): one page called Scoring, drawn three ways on real seasons with a made-up
// couch. Local development only (its route refuses anything else); nothing here writes, and no production screen links here.
//   /home/scoring-lab?d=board|episode|worth     big numbers · your episode · by worth
//     &w=survivor|challenge|nfl|dragrace|pool|pickem|betting|last    &as=runner|player|start
//     &open=<moment id>  &e=<moment id>:<points>,…  &way=nominus|clear|mom|chaos (&was= what it was)  &sheet=ways|add|name (&menu=mom, &typed=a name)  &own=checking|looks|rare
//     &why=1 (your last episode)  &all=1 (every bar)  &exact=1
import { useState } from "react";
import "./scoring.css";
import { Board } from "./board";
import { Episode } from "./episode";
import { SETS, type Edits, type Moment, type Way, type World } from "./model";
import { changed, wayName, type As, type Page } from "./parts";
import { Plain } from "./plain";
import { Worth } from "./worth";
import { ToastHost, toast } from "../../ui/toast";

// Two saved sets, one yours and one Dev's (made up, as the couch is).
SETS.set("mom", { id: "mom", name: "Mom rules", by: "You", base: "nominus", points: { immunityChallengeWon: 5, rewardChallengeWon: 2, tribalCouncilZeroVotes: 2, advantagesGot: 3 } });
SETS.set("chaos", { id: "chaos", name: "Chaos", by: "Dev", base: "clear", points: { advantagesCancelledVotes: 6, advantagesGot: 3, playedShotInTheDark: 3, tribalCouncilSurvivedVotes: 2, lostVote: 1 } });
/** What the season has that a set saved on the last one never heard of (made up: which ones really were new isn't in the copy). */
const FRESH = ["shotInTheDarkSafe", "journeysWent", "advantagesUsedAgainst"];

const OWN: Record<string, Omit<Moment, "group" | "end" | "did">> = {
  checking: { id: "own", label: "Cries on camera", points: 1, own: { counted: "each", ai: "checking" } },
  looks: { id: "own", label: "Cries on camera", points: 1, own: { counted: "each", ai: "looks" } },
  rare: { id: "own", label: "Sad vibes", points: 1, own: { counted: "once", ai: "rare", better: "Cries at Tribal Council" } },
};

export function ScoringLab({ worlds, q }: { worlds: Record<string, World>; q: Record<string, string | undefined> }) {
  const plain = ["pool", "pickem", "betting", "last"].includes(q.w ?? "") ? q.w! : null;
  const key = plain === "pickem" || plain === "betting" ? "nfl" : plain === "last" ? "survivor" : (q.w ?? "survivor");
  // "start51": Survivor 51 before it starts, for a set saved the season before.
  const real = worlds[key === "start51" ? "survivor" : key];
  const w: World = key === "start51" ? { ...real, key: "survivor", through: 0, starts: "Wednesday, September 23", out: {}, moments: real.moments.map((m) => ({ ...m, did: [] })) } : { ...real, key };
  const as = (q.as as As) ?? (w.through ? "runner" : "start");
  const own = (kind: string, did: Moment["did"] = []): Moment => ({ group: "Your own", end: false, did, ...OWN[kind] });
  const [mine, setMine] = useState<Moment[]>(q.own ? [own(q.own)] : []);
  const [way, setWay] = useState<Way>((q.way as Way) ?? "show");
  const [was, setWas] = useState<Way>((q.was as Way) ?? "show");
  const [edits, setEdits] = useState<Edits>(() => Object.fromEntries((q.e ?? "").split(",").filter(Boolean).map((x) => [x.split(":")[0], Number(x.split(":")[1])])));
  const [open, setOpen] = useState<string | null>(q.open ?? null);
  const [sheet, setSheet] = useState<Page["sheet"]>((q.sheet as Page["sheet"]) ?? null);
  const [exact, setExact] = useState(q.exact === "1");
  const [why, setWhy] = useState(q.why === "1");
  const page: Page = {
    w,
    as,
    moments: [...mine, ...w.moments],
    way,
    was,
    fresh: key === "start51" ? FRESH : [],
    typed: q.typed,
    edits,
    exact,
    open,
    sheet,
    why,
    setWay: (x) => (setEdits({}), setWay(x)),
    edit: (id, n) => setEdits((e) => ({ ...e, [id]: Math.max(-20, Math.min(20, n)) })),
    drop: () => (setEdits({}), setWay(was)),
    commit: () => {
      const back = { way: was, edits: {} as Edits };
      const n = changed(page).length;
      if (n) {
        const from = SETS.get(way);
        const name = from?.unnamed ? from.name : `${wayName(w, way)}, changed`;
        SETS.set("game", { id: "game", name, by: "You", base: from?.base ?? (way as "show"), points: { ...from?.points, ...edits }, unnamed: true });
      }
      setWay(n ? "game" : way);
      setWas(n ? "game" : way);
      setEdits({});
      setOpen(null);
      toast(as === "start" ? "Your game starts with these" : "Saved. Everyone’s told what changed", { undo: () => (setWay(back.way), setWas(back.way), setEdits(back.edits)) });
    },
    takeOut: (id) => (setMine((x) => x.filter((y) => y.id !== id)), setOpen(null)),
    keep: (name) => {
      const same = [...SETS.values()].find((x) => x.name === name);
      const id = same?.id ?? `set-${SETS.size}`;
      const from = SETS.get(way);
      SETS.set(id, { id, name, by: "You", base: from?.base ?? (way as "show"), points: { ...from?.points, ...edits } });
      setEdits({});
      setWay(id);
      setWas(id);
      setSheet(null);
      toast(`Saved as ${name}`);
    },
    setExact,
    setOpen,
    setSheet,
    setWhy,
    add: (m) => {
      // As the real check goes: nothing said for a moment, then what our AI expects.
      const id = `own-${mine.length}`;
      setMine((x) => [{ group: "Your own", end: false, did: [], id, label: m.label, points: m.points, own: { counted: m.counted, ai: "checking" } }, ...x]);
      setSheet(null);
      setTimeout(() => setMine((x) => x.map((y) => (y.id === id ? { ...y, own: { counted: m.counted, ai: /vibe|mood|feel/i.test(m.label) ? "rare" : "looks", better: "Cries at Tribal Council" } } : y))), 2500);
    },
    better: (id) => setMine((x) => x.map((y) => (y.id === id ? { ...y, label: y.own!.better!, own: { counted: y.own!.counted, ai: "looks" } } : y))),
  };
  const d = q.d ?? "board";
  return (
    <div data-scoring-lab={d} data-lab-ready>
      <ToastHost />
      {plain ? <Plain p={page} which={plain} d={d} /> : d === "episode" ? <Episode key={way} p={page} menu={q.menu} /> : d === "worth" ? <Worth key={way} p={page} menu={q.menu} /> : <Board key={way} p={page} all={q.all === "1"} menu={q.menu} />}
    </div>
  );
}
