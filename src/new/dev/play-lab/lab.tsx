"use client";

// Play's lab (docs/design-round/play-shape.md): the games' own place, on the app's real reads and the engine's own replays. Local
// development only (its route refuses anything else); no production screen links here or changes.
//   /home/play                               Play's first view
//   /home/play?w=traitors-guillotine[&play=0]   one what-if, a screen (scripts/dev-test/what-if.js writes them)
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useCouchHub, useCurrentCouch, useHome } from "../../data";
import { useMe } from "../../session";
import { TopBar } from "../../ui/bars";
import { NotesBell } from "../../hub/notes";
import { LookProvider, usePeopleLook } from "../../show/people-look";
import { useShow, type ShowData } from "../../screens/show-space";
import { clockFor } from "../../clock";
import { showWords } from "@/lib/game/show-words";
import { useHubModel } from "../home-lab/data";
import type { Overlay } from "../home-lab/r3/kit";
import { colourField } from "../../sports/team-field";
import { First } from "./first";
import { WhatIf, type Run } from "./what-if";

export function PlayLab({ runs, overlay }: { runs: Run[]; overlay: Overlay | null }) {
  clockFor(false);
  const me = useMe();
  const params = useSearchParams();
  const { data: home } = useHome();
  const couch = useCurrentCouch(home);
  const { data: hub } = useCouchHub(couch?.id ?? null);
  const look = usePeopleLook((couch?.members ?? []).map((x) => ({ id: x.userId, name: x.name })));
  const { model, ready } = useHubModel(home, couch, hub);
  const w = params.get("w");
  const settled = !!model && ready && !!hub;
  useEffect(() => {
    document.documentElement.dataset.labReady = settled ? "yes" : "no";
  }, [settled]);
  const run = runs.find((x) => x.key === w) ?? runs[0];
  return (
    <div className="pb-16" data-lab="play">
      <div className="relative z-20 text-white [&_header]:bg-transparent">
        <TopBar me={me} onProfile={() => {}} bell={<NotesBell />} couch={couch ? { name: couch.name, onClick: () => {} } : null} onStart={() => {}} />
      </div>
      <LookProvider look={look}>
        {settled && (w ? run && <One run={run} runs={runs} overlay={overlay} play={params.get("play") !== "0"} /> : <First model={model} runs={runs} overlay={overlay} art={(r) => <RunArt run={r} overlay={overlay} />} withShow={(r, f) => <WithShow run={r}>{f}</WithShow>} />)}
      </LookProvider>
    </div>
  );
}

/** The show's read for a run, once it's in; a sport's week has none in this world, so its words are made here. */
export function WithShow({ run, children }: { run: Run; children: (show: ShowData) => ReactNode }) {
  return run.seasonId ? <RealShow id={run.seasonId}>{children}</RealShow> : <SportShow run={run}>{children}</SportShow>;
}
function RealShow({ id, children }: { id: string; children: (show: ShowData) => ReactNode }) {
  const show = useShow(id);
  return show.header && show.space ? <>{children(show)}</> : null;
}
function SportShow({ run, children }: { run: Run; children: (show: ShowData) => ReactNode }) {
  const { data: home } = useHome();
  const any = home?.shows[0]?.seasonId ?? "";
  const real = useShow(any);
  const show = useMemo(() => ({ ...real, header: { ...real.header, seasonId: any, name: run.label, episodeCount: 1, show: { ...real.header?.show, name: run.label, kind: "sport" } }, words: showWords({ castaway: "Player", people: "Players", episode: "Week" }), upNext: null, play: run.weeks, latestAired: 1 }) as unknown as ShowData, [real, any, run]);
  return real.header ? <>{children(show)}</> : null;
}

/** The picture over it: the show's own; a sport's, both sides' best players on two fields. */
export function RunArt({ run, overlay }: { run: Run; overlay: Overlay | null }) {
  const a = run.seasonId ? overlay?.art[run.seasonId] : null;
  if (a?.back)
    // eslint-disable-next-line @next/next/no-img-element -- the show's own picture
    return <img src={a.back} alt="" className="size-full object-cover" style={{ objectPosition: a.key === "survivor" ? "58% 30%" : "50% 30%" }} />;
  const g = run.weeks[run.weeks.length - 1], you = g.table.find((x) => x.you), them = g.table.find((x) => !x.you);
  // Each side's best: whoever scored most for them that week.
  const pts = (id: string) => g.castWeeks?.points[id]?.reduce((a: number, b) => a + (b ?? 0), 0) ?? 0;
  const best = (x: typeof you, i: number) => g.cast.find((c) => c.id === [...(x?.team ?? [])].sort((a, b) => pts(b) - pts(a))[i])?.photo ?? null;
  return (
    <span className="absolute inset-0 block overflow-hidden" style={{ background: `linear-gradient(104deg, ${colourField("#c8102e", "lit")} 0 49.8%, ${colourField("#1d428a", "lit")} 50% 100%)` }}>
      <span className="absolute inset-0 mix-blend-overlay bg-[radial-gradient(70%_46%_at_14%_0%,rgba(255,255,255,.75),transparent),radial-gradient(70%_46%_at_92%_0%,rgba(255,255,255,.7),transparent)]" />
      {/* eslint-disable-next-line @next/next/no-img-element -- the league's own photo of him */}
      {best(you, 0) && <img src={best(you, 0)!} alt="" className="absolute -left-[66px] top-[50px] h-[240px] max-w-none" />}
      {/* eslint-disable-next-line @next/next/no-img-element -- the league's own photo of him */}
      {best(them, 0) && <img src={best(them, 0)!} alt="" className="absolute -right-[66px] top-[50px] h-[240px] max-w-none" />}
    </span>
  );
}

function One({ run, runs, overlay, play }: { run: Run; runs: Run[]; overlay: Overlay | null; play: boolean }) {
  const [i, setI] = useState(Math.max(0, runs.indexOf(run)));
  const r = runs[i];
  return (
    <WithShow key={r.key} run={r}>
      {(show) => <WhatIf run={r} show={show} art={<RunArt run={r} overlay={overlay} />} from={r.seasonId ? `Ep ${(show.upNext?.number ?? r.through + 1)}` : "Monday"} play={play} onNext={() => setI((x) => (x + 1) % runs.length)} />}
    </WithShow>
  );
}
