"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { User } from "lucide-react";
import { etaWords, fillLine, restWords, stepShare, type FillStep, type TileState } from "@/lib/season-fill";
import { AskAiPasteSheet, type AnswerCheck } from "../backstage/ask-ai";
import { fill, useFill, useHome, type FillState } from "../data";
import { paths } from "../routes";
import { useShowColour } from "../tune-in";
import { useNow } from "../ui/bars";
import { Btn, BtnLink } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { useWakeLock } from "../ui/keep-awake";
import { ReadyCard } from "./coming";
import { Face } from "./parts";
import { Slate } from "./slate";
import { epName } from "@/lib/game/show-words";

// Getting it ready (docs/PLAN-getting-it-ready.md; season-fill.ts): a season someone adds gets its rules, its cast and its
// episodes by itself, and this is how it looks while it does (the user's pick A, the Call sheet): a lower-third slate a step,
// slammed in as its turn comes, a red tally light on the one working and a check stamped on each as it lands; the cast's slate
// a strip of headshot frames, swept until the faces pop in; the episodes' a filmstrip of numbered tiles, each lit as it comes in
// (half lit with what happened, full with its results too). It plays in Add a show once a show's added, in a sheet from the
// show's header chip, and its pieces are the loading looks elsewhere: the Contestants tab's frames (CastComing), the Episodes
// tab's (EpisodesComing), both the call sheet itself since the looks pass (coming.tsx). Asking ChatGPT yourself is on every
// step, the free way for everyone (the user, 2026-11-01): Ask an AI's sheet with the step's question (its short /b/ link opens
// ChatGPT with it asked, then paste the answer back; Copy for any other AI).
// Reads poll while it's going (useFill); a run that stopped partway is carried on by the page that's open (useFillSync), and what
// lands reads the show again.
// After the user tried it (2026-11-01; /impeccable delight + animate): the working slate's cue bar, an estimate from what each
// step usually takes (lib/season-fill.ts stepShare, etaWords), honest when it runs long; the episode being looked up fills with
// its answer's own progress; steps to come are ghosted, not greyed; a face's photo lands with a camera flash, and a face with
// none is its initial in the show's colour; once Episode 1 is in, a plate says the rest come one at a time and we'll tell you.

const TITLE: Record<FillStep, (w: FillState["words"]) => string> = {
  rules: () => "How it's played",
  scores: () => "What counts",
  cast: (w) => `The ${w.people.toLowerCase()}`,
  nominees: () => "Who’s nominated",
  episodes: (w) => `${w.episodes}`,
};

/** A pasted answer looks whole: its JSON, start to end. */
const looksWhole: AnswerCheck = (text) => {
  const t = text.trim();
  const ok = t.length > 40 && t.indexOf("{") >= 0 && t.lastIndexOf("}") > t.indexOf("{");
  return { ok, line: ok ? "Looks like the whole answer" : "That doesn't look like the whole answer yet: copy all of it, JSON and all" };
};

/** What lands reads the show again (the cast, its episodes and stats, Home's poster), and a run that stopped partway is carried on
 *  by the page that's open, once each time it comes due. */
export function useFillSync(seasonId: string, f: FillState | undefined) {
  const qc = useQueryClient();
  const was = useRef<{ cast: number; lit: string; steps: string; status: string } | null>(null);
  const went = useRef<string | null>(null);
  useEffect(() => {
    if (!f) return;
    const now = { cast: f.cast.count, lit: f.episodes.map((e) => e.state[0]).join(""), steps: f.steps.map((s) => s.state[0]).join(""), status: f.status };
    const before = was.current;
    was.current = now;
    if (!before) return;
    const again = (...key: unknown[]) => qc.invalidateQueries({ queryKey: ["new-design", ...key] });
    if (now.cast !== before.cast) {
      again("stats", seasonId);
      again("space", seasonId);
      again("shapes", seasonId);
    }
    if (now.lit !== before.lit) {
      again("episodes", seasonId);
      again("recaps", seasonId);
      again("stats", seasonId);
      again("record", seasonId);
    }
    if (now.steps !== before.steps || now.status !== before.status) {
      again("space", seasonId);
      again("shapes", seasonId);
      again("home");
      again("make", seasonId);
    }
    // (An award show whose nominees aren't out yet isn't ready: its own line says when they are.)
    if (before.status === "going" && now.status === "done" && !f.waits) toast(`${f.label} is ready`);
  }, [f, qc, seasonId]);
  useEffect(() => {
    if (!f?.due || went.current === f.v) return;
    went.current = f.v;
    fill
      .go(seasonId)
      .then((s) => qc.setQueryData(["new-design", "fill", seasonId], s))
      .catch(() => undefined);
  }, [f?.due, f?.v, qc, seasonId]);
}

/** The cast's strip: their faces as they land (a few, then "+26"), else empty frames swept while they're being found. */
function Frames({ faces, count, working, max = 7 }: { faces: FillState["cast"]["faces"]; count: number; working: boolean; max?: number }) {
  if (!faces.length) {
    return (
      <div data-frames="empty" className="flex gap-1.5" aria-hidden>
        {Array.from({ length: max }, (_, i) => (
          <span
            key={i}
            className={`grid h-11 w-9 place-items-center rounded-[3px] bg-card outline-1 -outline-offset-1 outline-border ${working ? "nd-sweep" : ""}`}
            style={{ "--d": `${i * 90}ms` } as CSSProperties}
          >
            <User className="size-4 text-muted-foreground/50" aria-hidden />
          </span>
        ))}
      </div>
    );
  }
  // Those with a photo first: the strip shows faces while photos are still being found.
  const shown = [...faces].sort((a, b) => Number(!!b.photo) - Number(!!a.photo)).slice(0, max);
  return (
    <div data-frames="in" className="flex items-center gap-1.5">
      {shown.map((p, i) => (
        // Keyed by whether it has a photo, so one landing pops in with a camera flash.
        <span key={`${p.name}:${p.photo ? 1 : 0}`} title={p.name} className="nd-face-in relative h-11 w-9 flex-none overflow-hidden rounded-[3px]" style={{ "--d": `${i * 70}ms` } as CSSProperties}>
          {p.photo ? (
            <>
              <Face src={p.photo} name={p.name} className="size-full" />
              <i aria-hidden className="nd-flash absolute inset-0 bg-white" style={{ "--d": `${i * 70 + 120}ms` } as CSSProperties} />
            </>
          ) : (
            <span aria-hidden className="type-caption grid size-full place-items-center bg-[color-mix(in_srgb,var(--show)_32%,var(--card))] text-row text-foreground">
              {p.name.slice(0, 1)}
            </span>
          )}
        </span>
      ))}
      {count > shown.length && <span className="nd-face-in ml-1 text-detail font-bold text-muted-foreground" style={{ "--d": `${shown.length * 70}ms` } as CSSProperties}>+{count - shown.length}</span>}
    </div>
  );
}

const TILE: Record<TileState, string> = {
  waiting: "bg-card text-muted-foreground outline-1 -outline-offset-1 outline-border",
  asking: "nd-tally bg-[color-mix(in_srgb,var(--show)_40%,transparent)] text-foreground",
  // What happened is in, its results still to come: lit from the bottom, half way.
  half: "nd-tile-on bg-[linear-gradient(0deg,var(--show)_0_45%,var(--card)_45%)] text-foreground outline-1 -outline-offset-1 outline-[var(--show)]",
  done: "nd-tile-on bg-[var(--show)] text-white",
  none: "text-muted-foreground outline-1 -outline-offset-1 outline-dashed outline-border",
};

/** The episodes' filmstrip: a numbered tile each, lit as it comes in (swept as a whole while the step works). The one being looked
 *  up fills from the bottom as its answer comes (`now`, the bot's own progress), else pulses. */
export function Filmstrip({ tiles, working, now }: { tiles: FillState["episodes"]; working: boolean; now?: FillState["now"] }) {
  return (
    <div data-filmstrip className={`flex flex-wrap gap-1 rounded-[3px] ${working ? "nd-sweep" : ""}`}>
      {tiles.map((t) => {
        const share = t.state === "asking" && now?.episode === t.number && now.share != null ? now.share : null;
        return (
          // Keyed by its state too, so a tile that lights pops as it does.
          <span
            key={`${t.number}-${t.state}`}
            data-tile={t.number}
            data-state={t.state}
            className={`grid size-[26px] place-items-center rounded-[2px] text-badge font-bold tabular-nums ${share != null ? "text-foreground outline-1 -outline-offset-1 outline-[var(--show)] transition-[background] duration-1000" : TILE[t.state]}`}
            style={share != null ? { background: `linear-gradient(0deg, var(--show) 0 ${Math.round(share * 100)}%, color-mix(in srgb, var(--show) 22%, var(--card)) ${Math.round(share * 100)}%)` } : undefined}
          >
            {t.state === "none" ? "–" : t.number}
          </span>
        );
      })}
    </div>
  );
}

/** Episodes that are in (a "half" one still has its results to come, and one our bot couldn't find comes in later, by itself). */
const litOf = (f: FillState) => f.episodes.filter((e) => e.in).length;

/** The episodes' results phase: what happened is in for every episode, their results still coming one at a time. */
const resultsPhase = (f: FillState) => f.step === "episodes" && f.episodes.length > 0 && !f.episodes.some((e) => e.state === "waiting") && f.resultsLeft > 0;

/**
 * How far along it looks: the step it's on (`step`, 0 to 1: an estimate from how long it's been going against what it usually
 * takes; in the results phase, what's in plus how far the episode being looked up has got), the whole job (`share`), and the
 * estimate in words. Ticks each second while it's going.
 */
export function useFillProgress(f: FillState | undefined): { share: number; step: number; words: string | null } {
  const going = f?.status === "going";
  const now = useNow(!!going);
  if (!f || !going) return { share: f?.status === "done" ? 1 : 0, step: 0, words: null };
  const done = f.steps.filter((s) => s.state === "done").length;
  let step = 0;
  let words: string | null = null;
  if (resultsPhase(f)) {
    step = (litOf(f) + (f.now?.share ?? 0)) / f.episodes.length;
    words = restWords(f.resultsLeft, f.words, f.episodes.length);
  } else if (f.since && f.expectMs) {
    const elapsed = now - Date.parse(f.since);
    step = stepShare(elapsed, f.expectMs);
    words = f.away ? null : etaWords(elapsed, f.expectMs);
  }
  return { share: Math.min(1, (done + step) / Math.max(1, f.steps.length)), step, words };
}

/** The call sheet: what's happening now on a line (the tally lit while it goes), then a slate a step, that nobody has to wait, and the free way. */
export function CallSheet({ f, onPaste, pasteData = { "data-fill-paste": "" }, make }: { f: FillState; onPaste?: () => void; pasteData?: Record<`data-${string}`, string>; /** As Make it a game is opened from here (a sheet over the page closes). */ make?: () => void; }) {
  // Its answer needs a person before it's a game: whoever has it on their list is given the way there, and nobody else hears of it.
  const { data: home } = useHome();
  const mine = !!home?.shows.some((s) => s.seasonId === f.seasonId && (s.following || s.games.length));
  const colour = useShowColour(f.seasonId, f.backdropUrl || f.artUrl);
  const tiles = f.episodes.map((e) => e.state);
  const going = f.status === "going";
  const p = useFillProgress(f);
  const results = resultsPhase(f);
  // (On hold because our bot's done all it can today for somebody new, it's said: newcomers.ts.)
  const line = f.phase === "photos" ? "Finding their photos" : f.away && f.message ? f.message : f.waits && !going ? f.waits : fillLine({ step: f.step, status: f.status, tiles, full: litOf(f), away: f.away }, f.words);
  // What's being got now can be pasted instead (free, always), and never has to be: it carries on by itself, our bot away or not, so it's never the page's yellow. Not the photos,
  // nor the results one at a time (those are our bot's).
  const pasteable = (!going && !!f.waits) || (going && !!f.step && !f.phase && f.steps.some((s) => s.key === f.step && s.state === "working") && !(f.step === "episodes" && !f.episodes.some((e) => e.state === "waiting")));
  // Once Episode 1's in (what happened in it, or everything), the rest come one at a time: browse meanwhile, and we'll say when.
  const first = f.episodes[0];
  const browse = going && results && !!first && first.state !== "waiting" && first.state !== "asking";
  const photos = f.cast.faces.filter((x) => x.photo).length;
  return (
    <div data-call-sheet={f.status} data-step={f.step ?? ""} style={{ "--show": colour } as CSSProperties} className="flex flex-col gap-3.5">
      {going && (
        <p data-browse={browse || undefined} className="type-body leading-snug">
          You don&rsquo;t have to wait. We&rsquo;ll tell you when it&rsquo;s all in{browse ? `, ${restWords(f.resultsLeft, f.words, f.episodes.length)}` : ""}.
        </p>
      )}
      <p className="flex items-center gap-2 text-row font-semibold" aria-live="polite">
        {going && <i className="nd-tally size-2 flex-none rounded-full bg-live" aria-hidden />}
        <span data-call-line className="min-w-0 flex-1">
          {f.needsLook ? (mine ? "Nearly a game: what we found needs a look" : f.label) : line}
          {going && p.words && !results && <span className="font-normal text-muted-foreground"> · {p.words.charAt(0).toLowerCase() + p.words.slice(1)}</span>}
        </span>
        {going && <span data-call-count className="type-small flex-none text-muted-foreground">{`${f.steps.filter((s) => s.state === "done").length} of ${f.steps.length} done`}</span>}
      </p>
      {f.steps.map((s, i) => (
        <Slate
          key={`${s.key}-${s.state === "next" ? "next" : "on"}`}
          step={s.key}
          // (Waiting for somebody to look at it, not stopped.)
          state={f.needsLook && s.state === "stuck" ? "next" : s.state}
          index={i}
          title={TITLE[s.key](f.words)}
          // (With no number of its own, whose doing it was: a tick alone read as something you'd done.)
          count={s.key === "cast" && f.cast.count ? String(f.cast.count) : s.key === "episodes" && s.state !== "next" && f.episodes.length ? `${litOf(f)}/${f.episodes.length}` : f.needsLook && s.state === "stuck" ? "To check" : s.key === "nominees" && f.waits ? "To come" : s.state === "done" ? "Found" : s.state === "working" ? (f.away ? "On hold" : "Looking") : null}
          progress={s.state === "working" && s.key === f.step ? p.step : null}
        >
          {s.key === "cast" && s.state !== "next" ? (
            <>
              <Frames faces={f.cast.faces} count={f.cast.count} working={s.state === "working"} />
              {f.phase === "photos" && (
                <small data-photos className="mt-1.5 block text-detail text-muted-foreground">
                  {photos ? `${photos} of ${f.cast.count} photos found` : "Looking for their photos"}
                </small>
              )}
            </>
          ) : s.key === "episodes" && s.state !== "next" ? (
            <Filmstrip tiles={f.episodes} working={s.state === "working" && !results} now={f.now} />
          ) : null}
        </Slate>
      ))}
      {f.needsLook && mine && (
        <BtnLink wide href={`${paths.show(f.seasonId, "games")}?page=make`} data-fill-make onClick={make}>
          Make it a game
        </BtnLink>
      )}
      {f.status === "stuck" && f.message && !f.needsLook && <p className="text-detail font-semibold leading-snug text-live">{f.message}</p>}
      {pasteable && onPaste && (
        <Btn wide {...pasteData} onClick={onPaste}>
          {f.waits && !going ? "Are they out? Look them up with ChatGPT, free" : "Or look it up yourself with ChatGPT, free"}
        </Btn>
      )}
    </div>
  );
}

/** Ask ChatGPT yourself for the step it's on (Ask an AI's sheet: open the question in ChatGPT, paste its answer back; free). */
export function FillPasteSheet({ f, open, onOpenChange }: { f: FillState; open: boolean; onOpenChange: (o: boolean) => void }) {
  const qc = useQueryClient();
  const step = f.step ?? (f.waits ? "nominees" : "rules");
  const what =
    step === "rules"
      ? `Ask an AI how ${f.label} works: what happens in an episode, how people leave and what could score. Then paste its whole answer back here.`
      : step === "scores"
        ? `Ask an AI to put every moment of ${f.label} on our ladder, the same moment on the same rung every time, and to find what's missing. Then paste its whole answer back here.`
      : step === "cast"
        ? `Ask an AI who's in ${f.label}: their names, photos and the groups they start in. Then paste its whole answer back here.`
      : step === "nominees"
        ? `Ask an AI who’s nominated at ${f.label}: every award, and everybody up for it. Then paste its whole answer back here.`
        : `Ask an AI what happened in each ${f.words.episode.toLowerCase()} of ${f.label} that's out. Then paste its whole answer back here.`;
  return (
    <AskAiPasteSheet
      open={open}
      onOpenChange={onOpenChange}
      title={TITLE[step](f.words)}
      tag={`fill-${step}`}
      what={what}
      spoiler={
        step === "episodes"
          ? `Its answer says what happens in every ${f.words.episode.toLowerCase()} that's out. Not caught up? Let our bot do it, or ask someone on the couch who is.`
          : undefined
      }
      question={{ key: ["new-design", "fill-prompt", f.seasonId, step, f.v], load: () => fill.prompt(f.seasonId) }}
      check={looksWhole}
      onUse={async (answer) => {
        const after = await fill.paste(f.seasonId, answer);
        qc.setQueryData(["new-design", "fill", f.seasonId], after);
        toast(step === "episodes" ? "Filled in what happened" : step !== "nominees" ? "Got it" : after.waits ? "They aren’t out yet" : "The nominees are in");
        onOpenChange(false);
      }}
    />
  );
}

// ---- the sheet from the show's header ----

let openSeason: string | null = null;
const subs = new Set<() => void>();
/** Open how it's going for a season (the show header's chip, the Contestants tab). */
export function openGettingReady(seasonId: string | null) {
  openSeason = seasonId;
  subs.forEach((l) => l());
}
const useOpenSeason = () =>
  useSyncExternalStore(
    (l) => {
      subs.add(l);
      return () => subs.delete(l);
    },
    () => openSeason,
    () => null
  );

/** Copy and paste, opened from a call sheet: its own state, so the sheet that opened it can close first. */
export function useFillPaste(f: FillState | undefined) {
  const [open, setOpen] = useState(false);
  return { open: () => setOpen(true), sheet: f ? <FillPasteSheet f={f} open={open} onOpenChange={setOpen} /> : null };
}

/** How it's going, in a sheet over the show (its header chip opens it). */
export function GettingReadySheet({ seasonId }: { seasonId: string }) {
  const open = useOpenSeason() === seasonId;
  const f = useFill(seasonId).data;
  useWakeLock(open && f?.status === "going");
  const paste = useFillPaste(f);
  return (
    <>
      <Sheet open={open && !!f} onOpenChange={(o) => !o && openGettingReady(null)} title="Looking it up" subtitle={f?.label}>
        {f && (
          <div data-getting-ready-sheet>
            <CallSheet f={f} onPaste={paste.open} />
            {f.status === "stuck" && !f.needsLook && <RetryButton seasonId={seasonId} />}
          </div>
        )}
      </Sheet>
      {paste.sheet}
    </>
  );
}

export function RetryButton({ seasonId }: { seasonId: string }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  return (
    <Btn
      tone="must"
      wide
      data-fill-retry
      className="mt-4"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          qc.setQueryData(["new-design", "fill", seasonId], await fill.retry(seasonId));
        } catch (e) {
          toast.quiet((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? "Starting…" : "Try again"}
    </Btn>
  );
}

/** The show header's chip while it's being looked up: the tally light and what's being got ("Looking up the cast"). */
export function ReadyChip({ f }: { f: FillState }) {
  return (
    <button type="button" data-ready-chip={f.status} onClick={() => openGettingReady(f.seasonId)} className="nd-press -mx-[9px] -my-1.5 flex min-h-11 items-center gap-1.5 px-[9px]">
      {f.status !== "stuck" && <i className={`size-2 rounded-full bg-live ${f.status === "going" && !f.away ? "nd-tally" : ""}`} aria-hidden />}
      <span className="text-balance text-center leading-tight">
        {f.status === "stuck" ? "Try looking it up again" : f.away ? "On hold for now" : f.step === "episodes" && f.episodes.length ? `Looking up ${f.words.episodes.toLowerCase()}, ${litOf(f)} of ${f.episodes.length} in` : f.step === "rules" ? "Looking up how it’s played" : f.step === "scores" ? "Working out what counts" : f.step === "nominees" ? "Finding out who’s nominated" : f.step ? `Looking up the ${f.words.people.toLowerCase()}` : "Almost there"}
      </span>
    </button>
  );
}

/** The header's progress line in the show's colour: how many steps are in, a sheen running along it while it goes. */
export function ReadyLine({ f }: { f: FillState }) {
  const colour = useShowColour(f.seasonId, f.backdropUrl || f.artUrl);
  const share = Math.max(0.06, useFillProgress(f).share);
  return (
    <span aria-hidden data-ready-line className="absolute inset-x-0 bottom-0 h-[3px] overflow-hidden bg-[rgba(255,255,255,.12)]">
      <span className="absolute inset-y-0 left-0 w-full origin-left transition-transform duration-700 ease-out" style={{ background: colour, transform: `scaleX(${share})` }} />
      {f.status === "going" && <span className="nd-bar-run absolute inset-y-0 left-0 w-1/3 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,.7),transparent)]" />}
    </span>
  );
}

/** The cast's tab while the cast is coming: the call sheet itself, where the faces will be. */
export function CastComing({ f }: { f: FillState }) {
  return <Coming f={f} title={`Looking up the ${f.words.people.toLowerCase()}`} data={{ "data-cast-coming": f.status }} paste="data-cast-coming-paste" />;
}

/** The Episodes tab while they're being looked up: the same. */
export function EpisodesComing({ f }: { f: FillState }) {
  const n = f.episodes.length;
  return <Coming f={f} title={`Looking up ${n === 1 ? epName(f.words, 1, "long") : `${n} ${f.words.episodes.toLowerCase()}`}`} data={{ "data-episodes-coming": f.status }} paste="data-episodes-coming-paste" />;
}

/** Where its games will be, while it's being made one: the same. */
export function GameComing({ f }: { f: FillState }) {
  return <Coming f={f} title={`Getting ${f.label} ready to play`} data={{ "data-game-coming": f.status }} paste="data-game-coming-paste" />;
}

function Coming({ f, title, data, paste: attr }: { f: FillState; title: string; data: Record<`data-${string}`, string>; paste: `data-${string}` }) {
  const paste = useFillPaste(f);
  return (
    <>
      <ReadyCard title={title} seasonId={f.seasonId} art={f.backdropUrl || f.artUrl} note={null} data={data}>
        <CallSheet f={f} onPaste={paste.open} pasteData={{ [attr]: "" }} />
        {f.status === "stuck" && !f.needsLook && <RetryButton seasonId={f.seasonId} />}
      </ReadyCard>
      {paste.sheet}
    </>
  );
}
