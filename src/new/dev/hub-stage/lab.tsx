"use client";

// The hub stage: Channels, the hub the user picked (2026-12-22; docs/design-round/hub-channels.md), on the real reads (useHome, useCouchHub)
// and the stage's own (read.ts). Local development only (its route refuses anything else). The round's other two directions, Big Screen
// and Full Colour, are in the branch's history (c9ef08585).
//   /home/hub-stage?ch=<part of a channel's name>   opens on that channel (else on what can't wait)
//     [&since=replay]   opens as if you'd last looked this morning (the recordings'); settled: nothing plays (the stills')
//     [&art=none|nocut] [&names=long] [&idea=wait|recap]
//     [&play=<ms>]      your team's next score, that long after the page opens; [&scores=1] scores on (they're held unless you've asked)
import { useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { openStartGame } from "../../couch/start-game";
import { useCouchHub, useCurrentCouch, useHome, watching } from "../../data";
import { toast } from "../../ui/toast";
import { CouchPages } from "../../hub/couch-pages";
import { GuidePage } from "../../hub/guide";
import { ProfileSheet } from "../../hub/profile";
import { useMe } from "../../session";
import { LookProvider, usePeopleLook } from "../../show/people-look";
import { startTuneBack } from "../../tune-in";
import { Channels } from "./channels";
import { LiveProvider } from "./game";
import { AskHost, SinceProvider, Top } from "./kit";
import { stageOf } from "./model";
import type { StageExtra } from "./read";
import { Sheets } from "./sheets";
import "./stage.css";

export function HubStage({ extra }: { extra: StageExtra }) {
  const params = useSearchParams();
  const since = params.get("since");
  const me = useMe();
  const { data: read } = useHome();
  const [said, setSaid] = useState<Record<string, number>>({});
  const home = useMemo(() => (read ? { ...read, shows: read.shows.map((s) => (said[s.seasonId] > (s.seenThrough ?? 0) ? { ...s, seenThrough: said[s.seasonId] } : s)) } : read), [read, said]);
  const couch = useCurrentCouch(home);
  const { data: hub } = useCouchHub(couch?.id ?? null);
  const [profile, setProfile] = useState(false);
  const [yellow, setYellow] = useState(true);
  // I've seen it: saved as the app saves it, the page read again, and what changed plays (my own face, this time).
  const [look2, setLook2] = useState(0);
  const router = useRouter();
  const client = useQueryClient();
  const onSeen = useCallback(
    async (seasonId: string, n: number) => {
      // At once, then saved behind it.
      setSaid((x) => ({ ...x, [seasonId]: n }));
      setLook2((x) => x + 1);
      toast(`You\u2019ve seen Episode ${n}`, { undo: () => void watching.follow(seasonId, { seenThrough: n - 1 }).then(() => client.invalidateQueries({ queryKey: ["new-design"] }).then(() => (setSaid({}), router.refresh()))) });
      await watching.follow(seasonId, { seenThrough: n });
      await client.invalidateQueries({ queryKey: ["new-design"] });
      router.refresh();
    },
    [client, router]
  );
  const look = usePeopleLook((couch?.members ?? []).map((m) => ({ id: m.userId, name: m.name })));
  // The kept reads are the phone's: drawn once it's the phone drawing.
  const [phone, setPhone] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the lab alone: the real hub paints from kept reads as today's does
  useEffect(() => setPhone(true), []);
  // A show's own Back goes to /home, never to this lab: the films ask for its way back (the art dropping into its card) by hand.
  useEffect(() => {
    (window as unknown as { __hubBack?: (id: string) => boolean }).__hubBack = startTuneBack;
  }, []);
  // Bad art, for the lab: `none` (no picture, no poster), `nocut` (nobody to cut out, or a cut-out somebody took off).
  const art = params.get("art");
  const st = phone && home && couch && hub ? stageOf(home, couch, hub, art ? { ...extra, cuts: {} } : extra) : null;
  if (st?.team && params.get("names") === "long") for (const [x, n] of [[st.team.mine.away, "Buccaneers"], [st.team.mine.home, "Commanders"]] as const) x.name = n;
  if (st && art === "none") for (const w of [...st.mine, ...st.theirs]) Object.assign(w, { poster: null, s: { ...w.s, art: null } });
  return (
    // The first view is Night in either theme (it's the shows' art from edge to edge); the page under it follows the theme.
    <div className="relative bg-background text-foreground" data-hub={st ? "stage" : undefined}>
      <LookProvider look={look}>
        {st && home && couch && (
          <>
            <SinceProvider key={look2} st={st} mode={look2 > 0 ? "seen" : since === "replay" || since === "settled" ? since : null}>
              <LiveProvider g={st.team?.mine ?? null}>
                <AskHost>
                  <Sheets st={st} onSeen={onSeen}>
                    <Top st={st} yellow={yellow} onProfile={() => setProfile(true)} onStart={() => openStartGame({ couchId: couch.id })} />
                    <Channels st={st} onYellow={setYellow} onSeen={onSeen} start={params.get("ch")} onStart={() => openStartGame({ couchId: couch.id })} />
                  </Sheets>
                </AskHost>
              </LiveProvider>
            </SinceProvider>
            <ProfileSheet open={profile} onOpenChange={setProfile} me={me} couch={couch} hub={hub} />
            <CouchPages home={home} couch={couch} hub={hub} />
            <GuidePage home={home} couch={couch} />
          </>
        )}
      </LookProvider>
    </div>
  );
}
