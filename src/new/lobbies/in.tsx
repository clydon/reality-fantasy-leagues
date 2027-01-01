"use client";

// A lobby you've a seat in (docs/PLAN-lobbies.md; /lobbies/<id>, for whoever's in it alone), wherever you are in it: picking (pick.tsx), watching, what happened, and how you did (went.tsx). A private one opens on who's
// come and its link; its picking's a tap from there.
import { epName } from "@/lib/game/show-words";
import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Check, ListPlus } from "lucide-react";
import { lineSaid, lobbyPaths, nameSaid, seasonLine, type LobbyForm } from "@/lib/lobbies";
import { step } from "@/lib/step";
import type { LobbyRead } from "@/lib/server/show-lobbies";
import { CoverProvider } from "../covers/parts";
import { goTo } from "../nav";
import { endWatching } from "../show/watch-return";
import { FitName } from "../ui/fit-line";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { DoorArt, DoorName, drawn, Seat } from "./door";
import { isPrivate, roomLeft, SendLink } from "./own";
import { LobbyTop, Quiet, Yellow, type LobbyMe } from "./parts";
import { Picking, Shot } from "./pick";
import { useAct, useLobby } from "./read";
import { worldOf, type Cast } from "./show";
import { HowYouDid, KeepScore, WhatHappened } from "./went";
import { useEpisodeSaid } from "./when";

export function LobbyIn({ first, cast, me, next, form }: { first: LobbyRead; cast: Cast; me: LobbyMe; next: number | null; /** What there is to go by, while there's still picking to do. */ form: LobbyForm | null }) {
  const { data: l = first } = useLobby(first.id, first);
  const router = useRouter();
  const path = usePathname();
  const at = useSearchParams().get("at");
  const world = useMemo(() => worldOf(cast, l.season.artUrl), [cast, l.season.artUrl]);
  const [again, setAgain] = useState(false);
  const up = lobbyPaths.show(l.season.id, { episode: l.episode.n });
  const page = () => {
    if (l.you.done) {
      if (!l.results) return <Seats l={l} me={me} up={up} />;
      if (at === "keep" && l.you.guest) return <KeepScore l={l} me={me} onBack={() => router.back()} onKept={() => location.replace(path)} />;
      if (again || l.results.say.some((q) => q.said === null)) return <WhatHappened l={l} me={me} up={up} onDone={() => setAgain(false)} />;
      return <HowYouDid l={l} me={me} up={up} next={next} onKeep={() => router.push(`${path}?at=keep`)} onSayAgain={l.results.say.length ? () => setAgain(true) : null} />;
    }
    if (l.you.open && (!l.private || at === "pick")) return <Picking l={l} form={form} me={me} up={l.private ? path : up} />;
    return <Seats l={l} me={me} up={up} />;
  };
  return <CoverProvider value={world}>{page()}</CoverProvider>;
}

/** Who's in it, and what there is to do till it's over: a private one's link, the way back into the episode, and that you've finished it. */
function Seats({ l, me, up }: { l: LobbyRead; me: LobbyMe; up: string }) {
  const router = useRouter();
  const act = useAct(l.id);
  const [going, setGoing] = useState(false);
  const others = l.who.filter((w) => !w.you);
  const you = l.who.find((w) => w.you);
  const episodeSaid = useEpisodeSaid();
  const ep = epName(l.season.words, l.episode.n);
  const mine = (l.you.picks?.people ?? []).flatMap((id) => l.people.find((p) => p.id === id) ?? []);
  const waiting = l.you.done;
  const hosts = !!l.private?.host;
  const came = hosts && others.some((w) => !w.bot);
  useEffect(() => {
    if (came) step("private.came", l.season.id);
  }, [came, l.season.id]);
  /** Whoever they've tapped, to be taken out. */
  const [out, setOut] = useState<{ seat: string; name: string } | null>(null);
  const [asking, setAsking] = useState(false);
  const takeOut = async () => {
    if (!out || asking) return;
    setAsking(true);
    try {
      await act({ do: "out", seat: out.seat });
      setOut(null);
      toast(`${out.name} is out. The link’s a new one`);
    } catch (e) {
      toast((e as Error).message, { quiet: true });
    }
    setAsking(false);
  };
  const runs = l.who.find((w) => (w as { host?: boolean }).host && !w.you)?.name;
  const finish = async () => {
    if (going) return;
    setGoing(true);
    try {
      await act({ do: "done" });
      endWatching(l.season.id, l.episode.n);
    } catch (e) {
      toast((e as Error).message, { quiet: true });
    }
    setGoing(false);
  };
  return (
    <main data-lobby-in={l.id} className="relative flex min-h-[100svh] flex-col overflow-x-clip">
      <DoorArt s={l.season} kind={l.kind} />
      <LobbyTop up={up} me={me} right={l.private ? isPrivate : undefined} />
      <DoorName name={nameSaid(l)} on={`${seasonLine(l.season)}, ${episodeSaid(l.season.words.episode, l.episode)}`} line={waiting ? "Your picks are in." : `${lineSaid(l.line)}.`} />
      <ul aria-label="Who’s in it" className="relative mt-5 grid grid-cols-5 gap-y-2 px-3">
        <Seat you me={me} who={you} name="You" />
        {others.map((w, i) => (
          <Seat key={w.seat} who={w.bot ? drawn(w, i) : w} name={w.bot ? undefined : w.name} onTap={hosts && !w.bot ? () => setOut({ seat: w.seat, name: w.name }) : undefined} />
        ))}
        {Array.from({ length: l.private ? roomLeft(l.who.length, l.seats.of) : Math.max(0, l.seats.of - l.who.length) }, (_, i) => (
          <Seat key={`e${i}`} plus={!!l.private} />
        ))}
      </ul>
      {came && <p className="relative mt-4 px-4 text-body-small font-semibold text-foreground/85">Tap somebody to take them out.</p>}
      {mine.length > 0 && !l.you.open && (
        <div className="relative mt-5 flex items-center gap-3 px-4">
          <b className="text-body font-bold">Yours</b>
          {mine.map((p) => (
            <span key={p.id} className="block w-[72px] text-center">
              <Shot src={p.photo} name={p.name} className="h-[84px] w-full" />
              <span className="mt-1.5 block text-detail font-bold leading-[1.05]">
                <FitName px={13}>{p.name}</FitName>
              </span>
            </span>
          ))}
        </div>
      )}
      <div className="relative mt-auto px-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))] pt-4">
        {waiting ? (
          <>
            <p className="mb-4 text-body font-semibold leading-snug">The results aren’t in yet. Come back in the morning, and your score’s here.</p>
            <Yellow data-next="more" onClick={() => (step("lobby.more", l.season.id), goTo(router, up))}>
              More to play
            </Yellow>
          </>
        ) : l.you.open && l.private ? (
          <>
            {/* (Once somebody's been taken out, its letters are for whoever runs it alone.) */}
            {l.private.letters ? <SendLink letters={l.private.letters} what={`${nameSaid(l)} on ${seasonLine(l.season)}`} onSent={() => hosts && step("private.send", l.season.id)} /> : runs && <p data-ask-host className="mb-2 text-body font-semibold leading-snug">{`${runs} has the link, for anybody else who’s coming.`}</p>}
            <Quiet data-next="pick" icon={you?.picked ? Check : ListPlus} line={you?.picked ? "Change them till you start" : "They can catch up whenever they like"} onClick={() => goTo(router, lobbyPaths.pick(l.id))}>
              {you?.picked ? "Your picks are in" : "Start without them"}
            </Quiet>
          </>
        ) : (
          <>
            <Yellow data-next="watch" onClick={() => goTo(router, lobbyPaths.watch(l.season.id, l.episode.n, l.id, { go: l.you.started }))}>
              {l.you.started ? `Back to ${ep}` : `Watch ${ep}`}
            </Yellow>
            <Quiet data-next="finish" icon={Check} onClick={finish}>
              I’ve finished it
            </Quiet>
          </>
        )}
      </div>
      <Sheet low open={!!out} onOpenChange={(open) => !open && setOut(null)} title={out ? `Take ${out.name} out?` : ""} subtitle="They can’t come back in. The link you sent stops working, and there’s a new one here." busy={asking}>
        <Yellow data-next="take-out" busy={asking} onClick={takeOut}>
          {`Take ${out?.name ?? "them"} out`}
        </Yellow>
      </Sheet>
    </main>
  );
}
