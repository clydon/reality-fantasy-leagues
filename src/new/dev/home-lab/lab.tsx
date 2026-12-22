"use client";

// The home lab (the hub, round 2, pass A: docs/design-round/hub-r2-*.md): three directions for the couch's hub on the app's real reads
// and parts. Local development only (its route refuses anything else); no production screen links here or changes.
//   /home/lab?d=1|2|3|4 (4: the recommendation, 2 with the covers of 3)
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useCouchHub, useCurrentCouch, useHome } from "../../data";
import { useMe } from "../../session";
import { TopBar } from "../../ui/bars";
import { NotesBell } from "../../hub/notes";
import { ProfileSheet } from "../../hub/profile";
import { CouchPages } from "../../hub/couch-pages";
import { GuidePage } from "../../hub/guide";
import { openCouchSheet } from "../../couch/couch-sheets";
import { openStartGame } from "../../couch/start-game";
import { LookProvider, usePeopleLook } from "../../show/people-look";
import { clockFor } from "../../clock";
import { useHubModel } from "./data";
import { WeekDirection } from "./week";
import { BoardDirection } from "./board";
import { StoriesDirection } from "./stories";
import { PickDirection } from "./pick";
import { Lab3 } from "./r3/lab3";
import type { Overlay } from "./r3/kit";

const DIRECTIONS = { "1": WeekDirection, "2": BoardDirection, "3": StoriesDirection, "4": PickDirection } as const;

export function HomeLab({ overlay = null }: { overlay?: Overlay | null }) {
  clockFor(false);
  const me = useMe();
  const params = useSearchParams();
  const d = (params.get("d") ?? "1") as keyof typeof DIRECTIONS;
  const r3 = !!overlay && ["premiere", "lit", "lineup", "feature"].includes(d);
  const { data: home } = useHome();
  const couch = useCurrentCouch(home);
  const { data: hub } = useCouchHub(couch?.id ?? null);
  const [profile, setProfile] = useState(false);
  const look = usePeopleLook((couch?.members ?? []).map((m) => ({ id: m.userId, name: m.name })));
  const { model, ready } = useHubModel(home, couch, hub);
  const Direction = DIRECTIONS[d] ?? WeekDirection;
  const settled = !!model && ready && (!couch || !!hub);
  // The shots wait for this.
  useEffect(() => {
    document.documentElement.dataset.labReady = settled ? "yes" : "no";
  }, [settled]);
  return (
    <div className="pb-16" data-lab={d}>
      <div className={r3 ? "relative z-20 text-white [&_header]:bg-transparent" : ""}>
      <TopBar me={me} onProfile={() => setProfile(true)} bell={<NotesBell />} couch={couch ? { name: couch.name, onClick: () => openCouchSheet({ kind: "switch" }) } : null} onStart={() => home && openStartGame({ couchId: couch?.id ?? null })} />
      </div>
      <LookProvider look={look}>{r3 ? settled && <Lab3 d={d} model={model} overlay={overlay!} /> : model && (settled || d === "4") ? <Direction model={model} ready={settled} /> : <FirstHalf d={d} />}</LookProvider>
      <ProfileSheet open={profile} onOpenChange={setProfile} me={me} couch={couch} hub={hub} />
      <CouchPages home={home} couch={couch} hub={hub} />
      {home && <GuidePage home={home} couch={couch} />}
    </div>
  );
}

/** A phone that kept nothing: each direction's own places, wordless, at their full height, so nothing moves when they fill. */
function FirstHalf({ d }: { d: string }) {
  const box = "animate-pulse bg-card motion-reduce:animate-none";
  if (d === "2" || d === "4")
    return (
      <div aria-busy role="status" aria-label="Loading your couch" className="mt-2">
        <div className="flex pb-2.5 pl-32 pt-3">
          {[0, 1, 2].map((i) => (
            <span key={i} className="grid flex-1 place-items-center gap-1.5">
              <span className={`size-[52px] rounded-[3px] ${box}`} />
              <span className="h-[15px]" />
            </span>
          ))}
        </div>
        {[0, 1, 2].map((i) => (
          <div key={i} className={`h-[84px] border-t border-background ${box}`} />
        ))}
      </div>
    );
  if (d === "3")
    return (
      <div aria-busy role="status" aria-label="Loading your couch">
        <div className={`mx-4 mt-2 h-[76px] rounded-[4px] ${box}`} />
        <div className={`mt-3 h-[340px] ${box}`} />
      </div>
    );
  return (
    <div aria-busy role="status" aria-label="Loading your couch">
      <div className={`mt-1 h-[312px] ${box}`} />
      <div className="mt-10 flex flex-col gap-4 px-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className={`h-[64px] rounded-[4px] ${box}`} />
        ))}
      </div>
    </div>
  );
}
