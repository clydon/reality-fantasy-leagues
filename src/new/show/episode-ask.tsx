"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, ExternalLink } from "lucide-react";
import { chatLink } from "@/lib/ai-brief";
import { epName } from "@/lib/game/show-words";
import { episodeAsks, useAfterResults, useEpisodeAsk, type EpisodeAsk } from "../data";
import type { ShowData } from "../screens/show-space";
import { useWakeLock } from "../ui/keep-awake";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { Beats, ChatGptPicture, Quiet } from "./get-results";

// Get an episode (docs/design-round/episode-ask-shape.md; docs/PLAN-diy.md round 1): one sheet, for anyone on the show, that gets
// whatever an episode lacks, its results, its write-up, or both, or looks one up again. It opens where the gap is met: a reveal
// with no results, Tonight's Waiting for results, an episode's page, Last time with no recap. Two ways: our bot, or the question
// carried to ChatGPT, whose reply is one link that brings the answer home. Nothing is pasted, and nothing in it says what happened.
//
// A big cast takes a few links (the user, 2026-12-15): who went home counts as soon as the first is in, the full scores when the
// last is. The links are the couch's: whoever opens this next carries on from where it got to.

// Looked up again by someone who can choose (an admin, for now), nothing counts by itself: the new answer is compared with what's in,
// and what goes in, comes out or changes is ticked (docs/design-round/look-again-shape.md). It's the desk's own check, opened here.

const Compare = dynamic(() => import("./compare-results").then((m) => m.CompareResults), { ssr: false });

// ---------- opening it, from anywhere on the show ----------

interface Asked {
  n: number;
  again: boolean;
  /** What they were on their way to ("Reveal Ep 3"), offered once the results are in. */
  then?: { label: string; go: () => void };
  /** ChatGPT's link brought them here: what just landed is the news. */
  arrived?: boolean;
}
let store: { asked: Asked | null; k: number } = { asked: null, k: 0 };
const SERVER = store;
const listeners = new Set<() => void>();
const set = (asked: Asked | null) => {
  store = { asked, k: asked ? store.k + 1 : store.k };
  listeners.forEach((l) => l());
};
export const openEpisodeAsk = (n: number, o: { again?: boolean; then?: Asked["then"]; arrived?: boolean } = {}) => set({ n, ...o, again: !!o.again });
const useAsked = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => store,
    () => SERVER
  );

/** A refused reveal says the episode's results never came (season-episodes.ts refuseHole): that's this sheet's, not an error. */
export const lacksResults = (e: unknown) => /results aren't in yet/.test((e as Error)?.message ?? "");

/** The sheet's host, on every tab of a show. `?get=<n>`: ChatGPT's link brought the person back here. */
export function EpisodeAskHost({ show, seasonId }: { show: ShowData; seasonId: string }) {
  const { asked, k } = useAsked();
  const [shown, setShown] = useState<Asked | null>(null);
  /** The new answer being compared, once the sheet hands over to it. */
  const [compare, setCompare] = useState<{ n: number; again: string } | null>(null);
  if (asked && asked !== shown) setShown(asked);
  useEffect(() => {
    const url = new URL(window.location.href);
    const n = Number(url.searchParams.get("get"));
    if (!Number.isInteger(n) || n < 1) return;
    url.searchParams.delete("get");
    window.history.replaceState(window.history.state, "", url);
    // Never taken back on a cleanup: the address has been read by then, so a second run of this would find nothing to open.
    setTimeout(() => openEpisodeAsk(n, { arrived: true }), 0);
  }, []);
  return (
    <>
      {shown && (
        <EpisodeAskSheet
          key={k}
          show={show}
          seasonId={seasonId}
          a={shown}
          open={!!asked}
          onClose={() => set(null)}
          onCompare={(again) => {
            const n = shown.n;
            set(null);
            // Once this sheet has gone, its place in the history with it: two sheets never change over in one step.
            setTimeout(() => setCompare({ n, again }), 400);
          }}
        />
      )}
      {compare && <Compare key={`${compare.n}:${compare.again}`} seasonId={seasonId} n={compare.n} again={compare.again} onClose={() => setTimeout(() => setCompare(null), 400)} />}
    </>
  );
}

const possessive = (s: string) => (/s$/i.test(s) ? `${s}'` : `${s}'s`);

/** What the episode has and lacks, one connected group: a tick for what's in. */
function Has({ ask }: { ask: EpisodeAsk }) {
  const rows: [string, string, boolean][] = [
    ["Who went home", ask.results === "none" ? "Not in" : "In", ask.results !== "none"],
    ["Full scores", ask.results === "final" ? "In" : "Not in", ask.results === "final"],
    ...(ask.recap === null ? [] : [["The recap", ask.recap ? "In" : "Not in", ask.recap] as [string, string, boolean]]),
  ];
  return (
    <ul data-ask-has className="divide-y divide-border overflow-hidden rounded-[4px] bg-secondary">
      {rows.map(([what, line, is]) => (
        <li key={what} className="flex min-h-12 items-center justify-between gap-3 px-3.5">
          <b className="text-[16px] font-semibold">{what}</b>
          <span className={`flex items-center gap-1.5 text-[14px] ${is ? "text-foreground" : "text-muted-foreground"}`}>
            {is && <Check className="size-4" strokeWidth={3} aria-hidden />}
            {line}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** A big cast's links: one mark each, filled as they come in. */
function Parts({ of, done }: { of: number; done: number }) {
  return (
    <div data-ask-parts={`${done}/${of}`} role="img" aria-label={`${done} of ${of} links in`} className="mb-4">
      <span className="flex gap-1.5">
        {Array.from({ length: of }, (_, i) => (
          <i key={i} className={`h-1.5 flex-1 rounded-[2px] ${i < done ? "bg-foreground" : i === done ? "bg-foreground/40" : "bg-secondary"}`} />
        ))}
      </span>
      <small className="mt-1.5 block text-[13px] text-muted-foreground">{done ? `${done} of ${of} in` : `A big cast: ${of} links, one at a time`}</small>
    </div>
  );
}

const REFUSED: Record<string, (ep: string) => string> = {
  "not-found": (ep) => `ChatGPT couldn't find ${ep} yet. Try again in an hour.`,
  "mixed-up": () => "That answer didn't agree with itself, so it wasn't used. A fresh question usually works.",
  "other-show": () => "That answer was about another country's version of the show, so it wasn't used. A fresh question usually works.",
  part: () => "Copy ChatGPT's whole reply, then come back here.",
};

function EpisodeAskSheet({ show, seasonId, a, open, onClose, onCompare }: { show: ShowData; seasonId: string; a: Asked; open: boolean; onClose: () => void; onCompare: (again: string) => void }) {
  const couchId = show.couch?.id ?? null;
  const ep = epName(show.words, a.n, "long");
  const q = useEpisodeAsk(seasonId, couchId, a.n, open);
  const ask = q.data ?? null;
  const refresh = useAfterResults();
  const [busy, setBusy] = useState<"link" | "bot" | "undo" | "paste" | null>(null);
  /** The answers already yours when this opened: one that lands after is news. */
  const [had, setHad] = useState<string | null | undefined>(undefined);
  /** Our bot was asked here, for these. */
  const [bot, setBot] = useState(false);
  // Carrying on a look someone began again is the same look, wherever it's opened from.
  const again = a.again || !!ask?.parts?.again;
  /** Nothing changes until it's been compared. */
  const compares = !!ask?.compares && (again || !!ask.gets?.again);
  const [error, setError] = useState<string | null>(null);
  // Brought back by ChatGPT's link, the answer is in before this reads: then the last one is the news.
  if (ask && had === undefined) setHad(a.arrived && !ask.out ? null : (ask.mine?.run ?? null));
  const landed = ask?.mine && had !== undefined && ask.mine.run !== had ? ask.mine : null;
  const botGoing = !!ask && (!!ask.bot.results || (ask.bot.recap && bot));
  const botDone = bot && !!ask && !botGoing && !ask.gets?.results && !ask.gets?.recap;
  const waiting = !!ask?.out && !landed;
  useWakeLock(open && (waiting || botGoing));

  // Something landed: the episodes, the games and Tonight read again.
  const news = landed?.run ?? (botDone ? "bot" : null);
  const told = useRef<string | null>(null);
  useEffect(() => {
    if (!news || told.current === news) return;
    told.current = news;
    void refresh();
  }, [news, refresh]);

  const doing = async (what: typeof busy, go: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(what);
    setError(null);
    try {
      await go();
      await q.refetch();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  // The reply is still whole, only its link is cut: what was copied is read and mended (nothing is typed or pasted by hand).
  const pasteIt = () =>
    doing("paste", async () => {
      const text = await navigator.clipboard.readText().catch(() => "");
      if (!text) throw new Error("Nothing's copied yet. In ChatGPT, tap Copy under its reply.");
      const had = ask?.mine?.run ?? null;
      const now = await episodeAsks.paste(seasonId, couchId, a.n, text);
      setHad(had);
      if (now.review) onCompare(now.review);
    });
  /** Its last link came back broken: what it said is still in its reply. */
  const cut = !!ask?.out?.refused && (ask.out.refused === "part" || !REFUSED[ask.out.refused]);
  const openChat = () => {
    // Opened on the tap itself (one opened after the wait would be blocked), then pointed at ChatGPT.
    const tab = window.open("", "_blank");
    void doing("link", async () => {
      try {
        const { code } = await episodeAsks.link(seasonId, couchId, a.n, again);
        setHad(ask?.mine?.run ?? null);
        if (tab) tab.location.href = chatLink("chatgpt", `${window.location.origin}/b/${code}`);
      } catch (e) {
        tab?.close();
        throw e;
      }
    });
  };
  // ChatGPT's last link brought them back here: straight to what's different.
  const handed = useRef(false);
  useEffect(() => {
    if (!a.arrived || !ask?.review || handed.current) return;
    handed.current = true;
    onCompare(ask.review);
  }, [a.arrived, ask?.review, onCompare]);
  const askBot = () =>
    compares ? onCompare("bot") :
    doing("bot", async () => {
      await episodeAsks.bot(seasonId, couchId, a.n, again);
      setHad(ask?.mine?.run ?? null);
      setBot(true);
    });
  const undo = (run: string) =>
    doing("undo", async () => {
      await episodeAsks.undo(seasonId, couchId, a.n, run);
      await refresh();
      toast(`Taken back · ${ep} is as it was`);
      onClose();
    });

  const gets = ask?.gets ?? null;
  const only = gets && !gets.results ? "recap" : "results";
  const parts = ask?.parts ?? null;
  const alert = error && (
    <p role="alert" className="mt-3 text-[14px] text-live">
      {error}
    </p>
  );

  const title = ask?.review && !waiting
    ? "The new answer is in"
    : landed
    ? parts
      ? parts.in === 1 && !compares
        ? "Who went home is in"
        : `${parts.in} of ${parts.of} in`
      : landed.results
        ? `${ep} is in`
        : `${possessive(ep)} recap is in`
    : botDone
      ? `${ep} is in`
      : botGoing
        ? `Our bot is looking up ${ep}`
        : waiting
          ? ask?.out?.refused
            ? cut ? "That link broke" : "That one can't be used"
            : "When ChatGPT answers, tap its link"
          : ask && !ask.gets && !a.again
            ? `${ep} has everything`
            : again || ask?.gets?.again
              ? `Look ${ep} up again`
              : `Get ${possessive(ep)} ${only}`;

  const beat = ask?.review && !waiting ? "review" : landed || botDone ? "landed" : botGoing ? "bot" : waiting ? "waiting" : "before";
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title={title}>
      <div data-episode-ask={ask ? beat : "loading"} className="min-h-[300px] pb-2" aria-live="polite">
        {!ask ? (
          q.error ? (
            <p className="text-[15px] text-muted-foreground">{(q.error as Error).message}</p>
          ) : (
            <div aria-busy className="h-[200px] animate-pulse rounded-[4px] bg-secondary" />
          )
        ) : beat === "review" ? (
          <>
            <Btn tone="must" wide data-ask="compare" onClick={() => onCompare(ask.review!)}>
              See what&rsquo;s different
            </Btn>
          </>
        ) : beat === "landed" ? (
          <>
            {parts && <Parts of={parts.of} done={parts.in} />}
            <p className="flex items-center gap-3 text-[16px]">
              <span className="grid size-9 flex-none place-items-center rounded-full bg-good text-good-foreground">
                <Check className="size-5" strokeWidth={3} aria-hidden />
              </span>
              <span>
                {parts
                  ? compares
                    ? "Got it."
                    : parts.in === 1
                    ? "That counts now. The full scores count when the last link is in."
                    : "Kept. The full scores count when the last link is in."
                  : landed
                    ? `${landed.results && landed.recap ? "Results and recap" : landed.results ? "Results" : "Recap"}, brought in by you`
                    : "Looked up by our bot"}
              </span>
            </p>
            {parts ? (
              <Btn tone="must" wide disabled={!!busy} data-ask="next" onClick={openChat} className="mt-5">
                {busy === "link" ? "Getting it ready…" : "Open ChatGPT for the next one"}
                {busy !== "link" && <ExternalLink className="size-4" aria-hidden />}
              </Btn>
            ) : a.then && ask.results !== "none" ? (
              <Btn
                tone="must"
                wide
                data-ask="then"
                onClick={() => {
                  onClose();
                  a.then!.go();
                }}
                className="mt-5"
              >
                {a.then.label}
              </Btn>
            ) : (
              <Btn tone="ink" wide data-ask="done" onClick={onClose} className="mt-5">
                Done
              </Btn>
            )}
            {alert}
            <span className="flex justify-center gap-6">
              {parts && (
                <Quiet data-get="later" onClick={onClose}>
                  Do the rest later
                </Quiet>
              )}
              {landed && (landed.results || landed.recap) && (
                <Quiet data-get="undo" onClick={() => void undo(landed.run)}>
                  {busy === "undo" ? "Taking it back…" : "Undo"}
                </Quiet>
              )}
            </span>
          </>
        ) : beat === "bot" ? (
          <>
            <Has ask={ask} />
            <p className="mt-5 flex items-center gap-2.5 text-[15px] text-muted-foreground">
              <i className="size-2.5 flex-none animate-pulse rounded-full bg-foreground/70 motion-reduce:animate-none" aria-hidden />
              {ask.bot.results === "waiting" ? "Waiting its turn, then about 3 minutes." : "Reading the web. About 3 minutes."} You can leave this page.
            </p>
            <Btn tone="ink" wide data-ask="leave" onClick={onClose} className="mt-5">
              OK
            </Btn>
          </>
        ) : beat === "waiting" ? (
          <>
            {parts && <Parts of={parts.of} done={parts.in} />}
            {ask.out!.refused ? (
              <>
                <p role="alert" className="text-[16px] leading-snug">
                  {(REFUSED[ask.out!.refused] ?? REFUSED.part)(ep)}
                </p>
                {cut && (
                  <Btn tone="must" wide disabled={!!busy} data-ask="paste" onClick={() => void pasteIt()} className="mt-5">
                    {busy === "paste" ? "Reading it…" : "I copied it"}
                  </Btn>
                )}
                <Btn tone={cut ? "optional" : "must"} wide disabled={!!busy} data-ask="retry" onClick={openChat} className={cut ? "mt-2.5" : "mt-5"}>
                  {busy === "link" ? "Getting it ready…" : cut ? "Start this one over" : "Open ChatGPT again"}
                  {busy !== "link" && <ExternalLink className="size-4" aria-hidden />}
                </Btn>
              </>
            ) : (
              <>
                {!parts && <Beats at={1} />}
                <ChatGptPicture layer="who" episode={ep} recap={only === "recap"} />
                <p className="mt-5 flex min-h-11 items-center justify-center gap-2.5 text-[15px] text-muted-foreground">
                  <i className="size-2.5 animate-pulse rounded-full bg-foreground/70 motion-reduce:animate-none" aria-hidden />
                  Waiting for ChatGPT&rsquo;s answer
                </p>
                <a
                  data-ask="reopen"
                  href={chatLink("chatgpt", `${typeof window === "undefined" ? "" : window.location.origin}/b/${ask.out!.code}`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="nd-press mt-1 flex h-[52px] items-center justify-center gap-2 rounded-[3px] bg-card px-4 text-[15px] font-bold outline-1 -outline-offset-1 outline-input"
                >
                  Open ChatGPT again
                  <ExternalLink className="size-4" aria-hidden />
                </a>
                <Quiet data-get="fresh" onClick={openChat}>
                  {busy === "link" ? "Getting it ready…" : "It didn’t work: ask with a fresh question"}
                </Quiet>
              </>
            )}
            {alert}
          </>
        ) : !ask.gets ? (
          <>
            <Has ask={ask} />
            <Btn tone="ink" wide data-ask="done" onClick={onClose} className="mt-5">
              Done
            </Btn>
          </>
        ) : (
          <>
            {parts && <Parts of={parts.of} done={parts.in} />}
            <Has ask={ask} />
            <p className="mt-3 text-[14px] leading-snug text-muted-foreground">
              {compares
                ? "Nothing changes until you save."
                : ask.gets.again || again
                ? "What comes back counts as a fresh answer. Anyone whose points move is told."
                : ask.recap === null
                  ? "You won't see what happened: the answer comes back as a code."
                  : ask.gets.results
                    ? "Every game here scores as soon as it's in."
                    : "It shows for everyone here who has seen the episode."}
            </p>
            {ask.bot.can && (
              <Btn tone="must" wide disabled={!!busy} data-ask="bot" onClick={() => void askBot()} className="mt-5">
                {busy === "bot" ? "Asking…" : "Have our bot get it"}
              </Btn>
            )}
            <Btn tone={ask.bot.can ? "optional" : "must"} wide disabled={!!busy} data-ask="link" onClick={openChat} className={ask.bot.can ? "mt-2.5" : "mt-5"}>
              {busy === "link" ? "Getting it ready…" : ask.bot.can ? "Ask ChatGPT yourself" : "Open ChatGPT"}
              {busy !== "link" && <ExternalLink className="size-4" aria-hidden />}
            </Btn>
            <p className="mt-2 text-center text-[13px] text-muted-foreground">ChatGPT is free and needs no account. If the question just sits there, tap its arrow to send.</p>
            {alert}
          </>
        )}
      </div>
    </Sheet>
  );
}
