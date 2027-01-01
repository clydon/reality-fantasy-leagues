"use client";

// What the app's own watch along (../show/watch-along.tsx) is for somebody who's come to it from a lobby (docs/PLAN-lobbies.md, "One watch along, whatever you're playing" and "What's said in one"): the episode's clock and
// everybody's comments at their moments, and nothing of a couch's, since they may have none. Nobody types in one of an episode that's aired: an emoji's a tap (./cheers.tsx). One of Reddit's lines is taken down with a tap; how
// many are here is under what's on, never who; and their own picks are where somebody's games are. As it ends it's told so, and goes back to the lobby, where how they did is.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { lobbyPaths } from "@/lib/lobbies";
import { step } from "@/lib/step";
import type { LobbyRead } from "@/lib/server/show-lobbies";
import { useNav } from "../nav";
import { toast } from "../ui/toast";
import { Sheet } from "../ui/sheet";
import { NightRow } from "../watch/night";
import { With } from "../watch/parts";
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
    /** How many are on it, under what's on. */
    by: (
      <span data-lobby-here={here} className="block self-stretch">
        <With who={[]} words={[here > 1 ? `${here.toLocaleString("en-US")} watching` : "Just you"]} />
      </span>
    ),
    /** What they picked, under what's on. (Its room's kept while it's read.) */
    night: data ? <Yours l={data} /> : l && !l.only ? <div aria-hidden className="mx-3 mt-2.5 h-[60px] flex-none rounded-[4px] bg-card motion-safe:animate-pulse" /> : null,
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

const LEAD = { few: (n: number) => `Your ${n} picks`, pot: () => "Who goes home?", see: (n: number) => (n === 1 ? "Your guess" : `Your ${n} guesses`) };
/** What they picked, where somebody with games of their own has their night: a line of it, and all of it behind a tap. (Nothing's known to be right till it's over: src/lib/server/show-lobbies.ts.) */
function Yours({ l }: { l: LobbyRead }): ReactNode {
  const [open, setOpen] = useState(false);
  const people = (l.you.picks?.people ?? []).flatMap((id) => l.people.find((p) => p.id === id) ?? []);
  const said = l.asks.flatMap((q) => ((key) => (key ? [{ q: q.question, a: q.choices.find((c) => c.key === key)?.label ?? "Nobody", id: q.id }] : []))(l.you.picks?.answers?.[q.id]));
  const n = l.kind === "see" ? said.length : people.length;
  if (!n) return null;
  const lead = LEAD[l.kind](n);
  const first = people[0];
  return (
    <>
      <NightRow
        says={{ lead, n: null, of: "", under: null }}
        right={
          l.kind === "see" ? null : people.length > 1 ? (
            <span className="flex flex-none gap-1">
              {people.map((p) => <Shot key={p.id} src={p.photo} name={p.name} className="size-11 rounded-[2px]" />)}
            </span>
          ) : (
            <span className="flex flex-none items-center gap-2.5 text-right">
              <span>
                <span className="block text-detail text-muted-foreground">You said</span>
                <b className="block text-body font-bold leading-tight">{first.name}</b>
              </span>
              <Shot src={first.photo} name={first.name} className="size-11 rounded-[2px]" />
            </span>
          )
        }
        onOpen={() => setOpen(true)}
      />
      <Sheet open={open} onOpenChange={setOpen} title={lead}>
        <ul data-lobby-picks={l.kind} className="-mx-4 -mt-1">
          {people.map((p) => (
            <li key={p.id} className="flex min-h-[68px] items-center gap-3 border-t border-border px-4 first:border-t-0">
              <Shot src={p.photo} name={p.name} className="size-12 rounded-[2px]" />
              <span className="min-w-0 flex-1">
                <b className="block text-body font-bold leading-tight [overflow-wrap:anywhere]">{p.name}</b>
                {p.team && <span className="block text-detail text-muted-foreground">{p.team}</span>}
              </span>
            </li>
          ))}
          {said.map((x) => (
            <li key={x.id} className="flex min-h-[60px] items-center gap-3 border-t border-border px-4 py-2 first:border-t-0">
              <span className="min-w-0 flex-1 text-row leading-snug text-muted-foreground">{x.q}</span>
              <b className="max-w-[45%] flex-none text-right text-body font-bold leading-tight [overflow-wrap:anywhere]">{x.a}</b>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}
