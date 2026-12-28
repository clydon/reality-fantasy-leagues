"use client";

// What the app's own watch along (../show/watch-along.tsx) is for somebody who's come to it from a lobby (docs/PLAN-lobbies.md, "One watch along, whatever you're playing" and "What's said in one"): the episode's clock and
// everybody's comments at their moments, and nothing of a couch's, since they may have none. Nobody types in one of an episode that's aired; one of Reddit's lines is taken down with a tap; how many are here is said on the
// talk's edge; and their own picks stand at its foot. As it ends it's told so, and goes back to the lobby, where how they did is.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { lobbyPaths } from "@/lib/lobbies";
import { step } from "@/lib/step";
import type { LobbyRead } from "@/lib/server/show-lobbies";
import { useNav } from "../nav";
import { toast } from "../ui/toast";
import { Yellow } from "./parts";
import { Shot } from "./pick";
import { finished, hereIn, hiddenLines, takeDown, useAct, useLobby } from "./read";

/** How it was come to: which lobby; `only`: just the watch along, with nothing picked; `go`: Start's been pressed already, so its clock starts as it opens. */
export interface FromLobby {
  id: string;
  only: boolean;
  go: boolean;
}
const EVERY = 30_000;
/** Where it goes back to: the lobby, or for somebody only watching, the episode's list. */
export const backToLobby = (l: FromLobby, seasonId: string, episode: number) => (l.only ? lobbyPaths.show(seasonId, { episode }) : lobbyPaths.mine(l.id));

export function useLobbyWatch(l: FromLobby | null, seasonId: string, episode: number, phase: "start" | "on" | "end") {
  const nav = useNav();
  const act = useAct(l?.id ?? "");
  const { data } = useLobby(l && !l.only ? l.id : "");
  const id = l?.id ?? null;

  // In it, said every half minute for as long as it's in front of them.
  const [here, setHere] = useState(0);
  useEffect(() => {
    if (!id || phase !== "on") return;
    let gone = false;
    const say = () => document.visibilityState === "visible" && hereIn(id).then((r) => !gone && setHere(r.here), () => {});
    void say();
    const t = setInterval(say, EVERY);
    document.addEventListener("visibilitychange", say);
    return () => {
      gone = true;
      clearInterval(t);
      document.removeEventListener("visibilitychange", say);
    };
  }, [id, phase]);

  // It's begun: counted, with no name (lib/steps.ts). A private one's is the phone's that runs it, and nobody else's.
  const isPrivate = data?.private;
  const known = !!l?.only || !!data;
  useEffect(() => {
    if (!id || phase !== "on" || !known) return;
    if (!isPrivate) step("lobby.start", seasonId);
    else if (isPrivate.host) step("private.start", seasonId);
  }, [id, phase, known, isPrivate, seasonId]);

  // The lines they've taken down, on any phone of theirs.
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    if (!id) return;
    let gone = false;
    hiddenLines(seasonId, episode).then((r) => !gone && setHidden((x) => new Set([...x, ...r.hidden])), () => {});
    return () => {
      gone = true;
    };
  }, [id, seasonId, episode]);
  const down = useCallback(
    (line: string) => {
      setHidden((x) => new Set([...x, line]));
      // (Gone from here whatever the server makes of it: it's only ever said if it couldn't be told.)
      takeDown(seasonId, episode, line).then(
        () => toast("Taken down"),
        () => toast("Taken down here", { quiet: true })
      );
    },
    [seasonId, episode]
  );

  // It's over: said once, and on to how they did.
  const [failed, setFailed] = useState(false);
  const told = useRef(false);
  const to = l ? backToLobby(l, seasonId, episode) : "";
  const end = useCallback(async () => {
    if (!id || told.current) return;
    told.current = true;
    setFailed(false);
    try {
      // (What it answers is the lobby as it now is, so its page opens on how they did and never on what was so before the episode.)
      if (l?.only) {
        await finished(id);
        step("lobby.finish", seasonId);
      }
      else await act({ do: "done" });
      nav.replace(to);
    } catch {
      told.current = false;
      setFailed(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `nav` is new at every render, and this is for one moment
  }, [id, to, act, seasonId]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- what the end of the episode sets off, once
    if (phase === "end") void end();
  }, [phase, end]);

  const retry = () => void end();

  return {
    hidden,
    down: l ? down : null,
    left: here > 0 ? (
      <span data-lobby-here={here} className="flex items-center gap-1.5 text-detail font-bold">
        <i aria-hidden className="size-2 rounded-full bg-live" />
        <b className="type-num text-num-row leading-none">{here.toLocaleString("en-US")}</b>
        watching
      </span>
    ) : null,
    foot: data ? <Yours l={data} /> : null,
    over: (
      <div data-lobby-over className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        <b className="type-title !leading-[.9]" style={{ fontSize: 40 }}>
          {l?.only ? "That’s it" : "Adding it up"}
        </b>
        {failed && (
          <>
            <p className="text-body font-semibold">That didn’t get through.</p>
            <div className="w-full">
              <Yellow data-next="end-again" onClick={retry}>
                Try again
              </Yellow>
            </div>
          </>
        )}
      </div>
    ),
  };
}

/** Theirs, at the foot as they watch: who they picked, or what they said. */
function Yours({ l }: { l: LobbyRead }): ReactNode {
  const people = (l.you.picks?.people ?? []).flatMap((id) => l.people.find((p) => p.id === id) ?? []);
  const said = l.asks.flatMap((q) => ((key) => (key ? [{ q: q.question, a: q.choices.find((c) => c.key === key)?.label ?? "Nobody", id: q.id }] : []))(l.you.picks?.answers?.[q.id]));
  if (!people.length && !said.length) return null;
  return (
    <div data-lobby-foot={l.kind} className="relative z-20 flex flex-none items-center gap-3 border-t border-border bg-background px-4 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pt-3">
      <b className="flex-none text-body font-bold">Yours</b>
      {people.map((p) => (
        <span key={p.id} className="relative block">
          <Shot src={p.photo} name={p.name} className="h-[74px] w-[64px]" />
          <b className="absolute inset-x-0 bottom-0 block truncate rounded-b-[3px] bg-background/85 px-1 py-[3px] text-center text-detail font-bold leading-none">{p.name}</b>
        </span>
      ))}
      {said.length > 0 && (
        <ul className="-mr-4 flex min-w-0 flex-1 gap-1.5 overflow-x-auto pr-4 [scrollbar-width:none]">
          {said.map((x) => (
            <li key={x.id} className="w-[132px] flex-none rounded-[3px] bg-card px-2.5 py-2">
              <span className="line-clamp-2 min-h-[34px] text-detail font-semibold leading-tight text-foreground/85">{x.q}</span>
              <b className="mt-1 block truncate text-body font-extrabold leading-tight">{x.a}</b>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
