"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import { recaps, useRecaps, type AskedEpisode, type ResearchNow, type SeasonEpisodes } from "../data";
import { airedAt, dayDiff, justAired } from "../clock";
import type { ShowData } from "../screens/show-space";
import { epName } from "@/lib/game/show-words";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { useWakeLock } from "../ui/keep-awake";
import { useOnScreen } from "../ui/swipe-pages";
import { useNow } from "../ui/bars";
import { ReadyCard } from "./coming";
import { Slate } from "./slate";

// Fill in what happened (episode-recaps.ts, db/migrations/0143) on a show's Episodes tab: when episodes you've seen only say when
// they aired, one card asks ChatGPT what happened in each (our bot, else copy and paste the same prompt). The recaps are the
// season's, everyone's, and each row shows its own once you've seen it. While our bot asks, the card says so and the read polls;
// when it's done, the episodes read again.
//
// For a show made a game that nobody plays, the same ask looks up each episode's results (research-asks.ts, 0152), one at a
// time on the bot's clock: the card shows each episode's progress (waiting, being looked up, in, not found), and as each comes
// in the Cast tab's stats and the episodes read again. Whoever asked gets a notification as each one lands, so the page can be
// left. The Cast tab shows the same card (`eps` null: results only) while it has nothing to count. Since the looks pass (2026-12-24) it's the
// one look of anything still on its way (coming.tsx), a slate a part.

/** "Episode 4", "Episodes 1–7". */
function episodesLabel(ns: number[], w: ShowData["words"]): string {
  const [lo, hi] = [Math.min(...ns), Math.max(...ns)];
  return ns.length === 1 ? epName(w, lo, "long") : w.names ? `${epName(w, lo, "short")} to ${epName(w, hi, "short")}` : `${w.episodes} ${lo}–${hi}`;
}

/** `or`: what stands here when there's nothing of the season's to get (an episode's own results on their way). */
export function RecapsCard({ seasonId, show, eps, or = null }: { seasonId: string; show: ShowData; eps: SeasonEpisodes | null; or?: ReactNode }) {
  const blank = eps ? eps.episodes.filter((e) => e.status === "aired" && e.watched && !e.summary).map((e) => e.number) : [];
  // A show made a game (not a sport) may have results to look up; the server says whether it's ours to (nobody plays it).
  const game = show.ready && show.header?.show.kind !== "sport";
  // On an episode's page drawn beside the one on screen it only looks as it does there: that one's asks, and says when it's done.
  const here = useOnScreen();
  const now = useNow(false);
  const state = useRecaps(seasonId, here && (blank.length > 0 || game));
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [paste, setPaste] = useState(false);
  const asking = !!state.data?.asking;
  const results = state.data?.results ?? null;
  const asked = results?.asked ?? [];
  const going = asked.filter((a) => a.status === "waiting" || a.status === "asking");
  const failed = asked.filter((a) => a.status === "failed").map((a) => a.episode);
  const done = asked.filter((a) => a.status === "done");
  const missing = results?.missing ?? [];
  const was = useRef(asking);
  // The recaps' ask finished: read the episodes again, and say how it went.
  useEffect(() => {
    if (here && was.current && !asking) {
      qc.invalidateQueries({ queryKey: ["new-design", "episodes", seasonId] });
      if (state.data?.message) toast.quiet(state.data.message);
      else toast("Filled in what happened");
    }
    was.current = asking;
  }, [here, asking, qc, seasonId, state.data?.message]);
  // An episode's results came in: the stats, the episodes and the Episodes tab's record read again; the last one says so.
  const doneCount = done.length;
  const wasDone = useRef<number | null>(null);
  const stillGoing = going.length;
  useEffect(() => {
    if (here && wasDone.current !== null && doneCount > wasDone.current) {
      qc.invalidateQueries({ queryKey: ["new-design", "episodes", seasonId] });
      qc.invalidateQueries({ queryKey: ["new-design", "stats", seasonId] });
      qc.invalidateQueries({ queryKey: ["new-design", "record", seasonId] });
      if (!stillGoing) toast("Every episode's results are in");
    }
    if (state.data) wasDone.current = doneCount;
  }, [here, doneCount, stillGoing, qc, seasonId, state.data]);

  const resultsToAsk = missing.length + failed.length;
  const busyNow = asking || going.length > 0;
  useWakeLock(here && (busy || busyNow));
  if (!blank.length && !busyNow && !resultsToAsk) return or;
  const w = show.words;
  const h = show.header!;
  const ask = async () => {
    setBusy(true);
    try {
      qc.setQueryData(["new-design", "recaps", seasonId], await recaps.ask(seasonId));
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  // One ask covers every episode that's out without one, seen or not (the user, 2026-11-01: with several out, say so, not just
  // the ones you've seen): how many aired isn't a spoiler, and each shows once you've seen it.
  const out = state.data?.missing.length ? state.data.missing : blank;
  const about = [...new Set([...(blank.length || asking ? out : []), ...missing, ...asked.map((a) => a.episode)])].sort((a, b) => a - b);
  const label = about.length ? episodesLabel(about, w) : w.episodes;
  const away = state.data?.available === false;
  // Our bot asks two hours after an episode ends, and again within the day (episode-recaps.ts recapsDueAt): when that day's up, while it isn't.
  const airAt = about.length === 1 ? (eps?.episodes.find((e) => e.number === about[0])?.airAt ?? null) : null;
  const by = airAt ? Date.parse(airAt) + 24 * 3600_000 : null;
  const soon = by != null && now < by + 3 * 3600_000 ? (dayDiff(by, now) > 0 ? "tomorrow night" : "tonight") : null;
  // Its parts, as everywhere (coming.tsx): it aired, what happened in words, then who did what (its results, an episode at a time).
  const words = asking ? "working" : blank.length ? "next" : "done";
  const who = going.length ? "working" : !missing.length && !failed.length && (asked.length > 0 || words === "done") ? "done" : "next";
  const nowOn = results?.now ?? null;
  const spoken = going.length ? rollWords(nowOn ?? { episode: going[0].episode, stage: "waiting", done: null, of: null, share: null }, w, !nowOn) : null;
  const again = nowOn ? (asked.find((a) => a.episode === nowOn.episode)?.again ?? null) : (going[0]?.again ?? null);
  return (
    <>
      <ReadyCard
        title={busyNow ? `Looking up ${label}` : `What happened in ${label} isn’t in yet`}
        seasonId={seasonId}
        art={h.show.backdropUrl || h.show.artUrl}
        note={`You don’t have to wait. ${busyNow ? "We’ll tell you as each one comes in." : about.length > 1 ? "They come in by themselves." : soon ? `It’s usually in by ${soon}.` : "It comes in by itself."}`}
        data={{ "data-recaps": busyNow ? "asking" : "ask" }}
        foot={
          busyNow ? null : (
            <>
              {!away && (
                <Btn wide data-recaps-ask disabled={busy || !state.data} onClick={ask}>
                  {busy ? "Asking…" : !blank.length && !missing.length ? "Try again" : about.length > 1 ? `Get all ${about.length} now` : "Get it now"}
                </Btn>
              )}
              {blank.length > 0 &&
                (away ? (
                  // Our bot isn't here to ask: this is the way to have it now, so it's the button.
                  <Btn wide data-recaps-paste onClick={() => setPaste(true)}>
                    Look it up yourself with ChatGPT, free
                  </Btn>
                ) : (
                  <button type="button" data-recaps-paste onClick={() => setPaste(true)} className="nd-press type-small flex min-h-11 items-center text-muted-foreground underline decoration-border underline-offset-4">
                    Or look it up yourself with ChatGPT, free
                  </button>
                ))}
              {!blank.length && away && <p className="type-small text-muted-foreground">Try again in a little while.</p>}
            </>
          )
        }
      >
        <Slate step="aired" state="done" index={0} title={about.length === 1 ? "It aired" : "They aired"} count={airAt ? (justAired(airAt, now) ? "Just now" : airedAt(Date.parse(airAt), now)) : null} />
        {(blank.length > 0 || asking || words === "done") && show.header?.show.kind !== "sport" && <Slate step="words" state={words} index={1} title="What happened" when="To come" />}
        {(missing.length > 0 || asked.length > 0) && (
          <Slate step="results" state={who} index={2} title="Who did what" count={asked.length ? `${done.length} of ${asked.length}` : null} when="To come" progress={nowOn?.share ?? null}>
            {asked.length > 0 && (
              <div data-results-progress>
                <ol data-results-count={done.length} className="flex flex-wrap gap-1.5">
                  {asked.map((a) => (
                    <Tile key={`${a.episode}-${a.status}`} a={a} words={w} next={!nowOn && going[0]?.episode === a.episode} share={nowOn?.episode === a.episode ? nowOn.share : null} />
                  ))}
                </ol>
                {spoken && (
                  <p data-results-now data-queued={nowOn ? undefined : ""} className="type-small mt-2 text-muted-foreground" aria-live="polite">
                    <b className="font-semibold text-foreground">{`${epName(w, (nowOn ?? going[0]).episode, "short")} · ${spoken.title}`}</b>
                    {again && <span data-results-again={again}>{` · ${AGAIN_WORDS[again]}`}</span>}
                  </p>
                )}
              </div>
            )}
          </Slate>
        )}
        {!asking && (state.data?.message || (!busyNow && !blank.length && !missing.length && failed.length > 0)) && (
          <p className="type-small font-semibold text-live">{state.data?.message ?? `${episodesLabel(failed, w)} couldn’t be found.`}</p>
        )}
      </ReadyCard>
      <PasteSheet
        open={paste}
        onOpenChange={setPaste}
        prompt={async () => (await recaps.prompt(seasonId)).prompt}
        save={async (answer) => {
          const saved = await recaps.paste(seasonId, answer);
          qc.setQueryData(["new-design", "recaps", seasonId], saved);
          await qc.invalidateQueries({ queryKey: ["new-design", "episodes", seasonId] });
          return saved.filled;
        }}
      />
    </>
  );
}

const STATUS_WORDS: Record<AskedEpisode["status"], string> = { waiting: "waiting its turn", asking: "being looked up", done: "in", failed: "not found" };
/** What an episode looked up already is asked again for (the maker's scoring added a question: scoring.tsx). */
const AGAIN_WORDS: Record<NonNullable<AskedEpisode["again"]>, string> = { missing: "The new question", full: "Everything again" };

/** An episode asked for, as the call sheet's own tile (getting-ready.tsx): in, being looked up (filling as its answer comes), its turn to come, or
 *  not found. */
function Tile({ a, words: w, next, share }: { a: AskedEpisode; words: ShowData["words"]; /** The next in the queue, about to start. */ next: boolean; share: number | null }) {
  const live = a.status === "asking" || next;
  const look = a.status === "done" ? "nd-tile-on bg-[var(--show)] text-white" : live ? "nd-tally bg-[color-mix(in_srgb,var(--show)_40%,transparent)] text-foreground" : a.status === "failed" ? "text-live outline-1 -outline-offset-1 outline-live" : "bg-card text-muted-foreground outline-1 -outline-offset-1 outline-border";
  return (
    <li
      data-result-ep={a.episode}
      data-status={a.status}
      aria-label={`${epName(w, a.episode, "long")}${a.again ? ` (${AGAIN_WORDS[a.again].toLowerCase()})` : ""}: ${STATUS_WORDS[a.status]}`}
      className={`grid h-[26px] min-w-[26px] place-items-center rounded-[2px] px-1 text-badge font-bold tabular-nums ${share != null ? "text-foreground outline-1 -outline-offset-1 outline-[var(--show)]" : look}`}
      style={share != null ? { background: `linear-gradient(0deg, var(--show) 0 ${Math.round(share * 100)}%, color-mix(in srgb, var(--show) 22%, var(--card)) ${Math.round(share * 100)}%)` } : undefined}
    >
      {w.names ? epName(w, a.episode, "col") : a.episode}
    </li>
  );
}

/** Where the episode being asked now has got to (`queued`: next in line, nothing running yet). */
function rollWords(now: ResearchNow, w: ShowData["words"], queued: boolean): { title: string } {
  if (queued) return { title: "Starting" };
  if (now.stage === "writing" && now.of != null && now.done != null) return { title: `${now.done} of ${now.of} ${w.people.toLowerCase()} written up` };
  // No head count for an episode you haven't seen (who's still in by then would give exits away).
  if (now.stage === "writing") return { title: "Writing it up" };
  if (now.stage === "asking") return { title: "Reading the recaps" };
  if (now.stage === "waiting") return { title: "Up next" };
  return { title: "Starting" };
}

/** Copy and paste: the prompt to copy into any AI chat that searches the web, and its answer pasted back (`save` answers how many
 *  it filled in). Fill in what happened's, and Fill in who's playing's (roster.tsx). */
export function PasteSheet({
  open,
  onOpenChange,
  prompt,
  save: send,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  prompt: () => Promise<string>;
  save: (answer: string) => Promise<number>;
}) {
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(await prompt());
      toast("Copied. Paste it into ChatGPT, then paste its answer here");
    } catch (e) {
      toast.quiet((e as Error).message);
    }
  };
  const save = async () => {
    setBusy(true);
    try {
      toast(`Filled in ${await send(answer)}`);
      setAnswer("");
      onOpenChange(false);
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Copy and paste" subtitle="Any AI chat that searches the web">
      <div data-paste-sheet className="flex flex-col gap-3">
        <Btn wide data-paste-copy onClick={copy}>
          <Copy className="size-4" aria-hidden />
          Copy the question
        </Btn>
        <textarea
          data-paste-answer
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder="Paste its whole answer here"
          rows={6}
          className="w-full rounded-[3px] bg-background p-3 text-row outline-2 -outline-offset-2 outline-border focus:outline-chyron-line"
        />
        <Btn tone="must" wide data-paste-save disabled={busy || !answer.trim()} onClick={save}>
          {busy ? "Saving…" : "Save"}
        </Btn>
      </div>
    </Sheet>
  );
}
