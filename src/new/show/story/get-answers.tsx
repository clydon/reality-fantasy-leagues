"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
import { chatLink } from "@/lib/ai-brief";
import { storyApi, useAfterStory, useStoryRun, type StoryPage, type StoryPageItem } from "../../data";
import { useWakeLock } from "../../ui/keep-awake";
import { Btn } from "../../ui/parts";
import { Sheet } from "../../ui/sheet";
import { Beats, ChatGptPicture, Quiet } from "../get-results";
import { useSay } from "../say";

// Get the answers with your own ChatGPT (docs/design-round/scripted-games-shape.md, "Getting the answers"): the app's one way of getting anything (get-results.tsx), for everything still open of an
// episode or for one question alone. Open ChatGPT, tap the link it writes, and they're on the page: the sheet puts itself away. Nothing here says what it found or didn't.

/** What came of a trip that brought nothing home. */
const CAME: Record<string, (ep: string) => string> = {
  "not-found": (ep) => `ChatGPT couldn’t find ${ep} yet. Try again in an hour.`,
  part: () => "Part of its link was missing. Copy ChatGPT’s whole reply, then tap Paste it.",
};

export function GetAnswers({ d, seasonId, one, onClose }: { d: StoryPage; seasonId: string; one: StoryPageItem | null; onClose: () => void }) {
  const say = useSay();
  const [open, setOpen] = useState(true);
  const [run, setRun] = useState<string | null>(null);
  const [trouble, setTrouble] = useState(false);
  const after = useAfterStory();
  const state = useStoryRun(seasonId, run).data?.state ?? null;
  const waiting = !!run && !(state && state !== "out");
  useWakeLock(open && waiting);
  const shut = () => {
    setOpen(false);
    setTimeout(onClose, 260);
  };
  // Home: the page has them, so the sheet's done.
  const told = useRef(false);
  useEffect(() => {
    if (state !== "in" || told.current) return;
    told.current = true;
    after(seasonId, d.leagueId);
    const t = setTimeout(() => {
      setOpen(false);
      setTimeout(onClose, 260);
    }, 0);
    return () => clearTimeout(t);
  }, [state, after, seasonId, d.leagueId, onClose]);

  // Opened on the tap itself (one opened after the wait would be blocked), then pointed at ChatGPT.
  const tab = useRef<Window | null>(null);
  const openTab = () => {
    tab.current = window.open("", "_blank");
  };
  const go = async () => {
    try {
      const { code, run: r } = await storyApi.link(seasonId, d.leagueId, d.episode, one?.id ?? null);
      if (tab.current) tab.current.location.href = chatLink("chatgpt", `${window.location.origin}/b/${code}`);
      told.current = false;
      setTrouble(false);
      setRun(r);
    } catch (e) {
      tab.current?.close();
      throw e;
    }
  };
  // Its reply is still whole where only its link was cut: what was copied is read, nothing typed.
  const paste = async () => {
    const text = await navigator.clipboard.readText().catch(() => "");
    if (!text) throw new Error("Nothing’s copied yet. In ChatGPT, tap Copy under its reply.");
    await storyApi.paste(seasonId, run!, text);
    after(seasonId, d.leagueId);
    shut();
  };
  const came = state && state !== "in" && state !== "out" ? (CAME[state] ?? CAME.part)(say.ep(d.episode)) : null;
  const title = waiting || trouble ? "When ChatGPT’s done, tap its link" : one ? one.past : `Get ${say.ep(d.episode)}’s answers`;
  const ask = (words: string, must: boolean) => (
    <Btn tone={must ? "must" : "optional"} wide data-get="open" onClick={openTab} action={go} busyLabel="Getting it ready…" className="mt-5 h-[52px]">
      {words}
      <ExternalLink className="size-4" aria-hidden />
    </Btn>
  );
  const pasteIt = (must: boolean) => (
    <Btn tone={must ? "must" : "optional"} wide data-get="paste" action={paste} className={`h-[52px] ${must ? "mt-5" : "mt-2"}`}>
      Paste it
    </Btn>
  );
  return (
    <Sheet open={open} onOpenChange={(o) => !o && shut()} title={title}>
      <div className="pb-2" data-story-get-sheet={waiting ? (trouble ? "trouble" : "waiting") : came ? "came-back" : "before"}>
        {!waiting ? (
          <>
            <Beats at={0} />
            {came ? (
              <p role="alert" className="text-body leading-6">
                {came}
              </p>
            ) : (
              <ul className="space-y-1.5 text-body leading-6">
                <li>{one ? "ChatGPT looks up just this one." : "ChatGPT looks them up."}</li>
                <li>It&rsquo;s free, and you don&rsquo;t need an account.</li>
              </ul>
            )}
            {ask(came ? "Ask ChatGPT again" : "Open ChatGPT", true)}
            {came && state !== "not-found" ? pasteIt(false) : <p className="mt-2 text-center text-body-small text-muted-foreground">If it shows the question and waits, tap its arrow to send.</p>}
          </>
        ) : trouble ? (
          <>
            <Beats at={1} />
            <p className="text-body leading-6">If its link didn&rsquo;t open, copy ChatGPT&rsquo;s whole reply and paste it here.</p>
            {pasteIt(true)}
            <div className="-mt-3">{ask("Ask ChatGPT again", false)}</div>
          </>
        ) : (
          <>
            <Beats at={1} />
            <ChatGptPicture episode={`${say.Ep(d.episode)}`} found={`Checked ${say.ep(d.episode)}.`} what={one ? "answer" : "answers"} />
            <p className="mt-5 flex min-h-[52px] items-center justify-center gap-2.5 text-row text-muted-foreground" aria-live="polite">
              <i className="size-2.5 animate-pulse rounded-full bg-foreground/70" aria-hidden />
              Waiting for ChatGPT&rsquo;s answer
            </p>
            <Quiet data-get="trouble" onClick={() => setTrouble(true)}>
              It didn&rsquo;t work
            </Quiet>
          </>
        )}
      </div>
    </Sheet>
  );
}
