"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeftRight, Check, ChevronDown, ChevronRight, History, Plus, X } from "lucide-react";
import { chatLink } from "@/lib/ai-brief";
import type { CheckMoment, ResultsCheck as Checked } from "@/lib/server/results-check";
import { Face } from "../show/parts";
import { Btn } from "../ui/parts";
import { useWakeLock } from "../ui/keep-awake";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { deskGet, deskSend, type DeskEpisode } from "./data";

// Check the results (docs/design-round/results-check-journey.md, -first-view.md and -shape.md; the user, 2026-12-14: "an
// elegant UIUX solution that doesnt involve pasting anything. Itll graphically show us cast faces and the moments. clearly
// tell us what is missed, what was incorrect, etc. then a toggle of whether or not we send 'results changed' updates").
//
// One row at the top of the Episode page's Results (one height in every state) opens one tall sheet. A tap reads the show's
// own sources (src/lib/server/results-check.ts: a program, nothing pasted) and the sheet says what's missed and what's
// wrong, by person: MISSED is a hollow tag with a plus (it isn't in the games yet), WRONG a solid tag with a cross (it is),
// so the two differ without colour. Everything two sources agree on is ticked; one source alone, a split and a result
// decided by hand are under Left alone, unticked. A person's face opens their moments, each a switch, with Add a moment for
// the rest of the show's list: the by-hand way, for one person at a time. One button applies everything; Tell players is
// above it, on every time the sheet opens. Nothing changes until that button, so every other tap is undone by the same tap
// and closing loses nothing. Undo is on the toast (the notice waits for it) and in the page's History after.

type Moment = CheckMoment & { byHand?: boolean };
type Level = { k: "list" } | { k: "who" } | { k: "person"; name: string; from: "list" | "who" };

const lower = (s: string) => s.trim().toLowerCase();
/** The time now, read in a handler (never while drawing). */
const clock = () => Date.now();
/** "Wikipedia, the Survivor Wiki and survivoR": a name that starts small (survivoR) goes last, so no sentence opens with it. */
const andList = (list: string[]) => {
  const small = (x: string) => Number(/^[a-z]/.test(x.replace(/^the /, "")));
  const a = [...list].sort((x, y) => small(x) - small(y));
  return a.length <= 1 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`;
};
/** A sentence's first letter, unless it's a name that starts small. */
const sentence = (s: string) => (/^(the|a|an) /.test(s) ? s.charAt(0).toUpperCase() + s.slice(1) : s);
/** "the Survivor Wiki", as it reads inside a sentence. */
const named = (s: string) => (/ Wiki$/.test(s) || s === "AI" ? `the ${s}` : s);
const agoOf = (at: number, now: number) => {
  const min = Math.round((now - at) / 60_000);
  const h = Math.round(min / 60);
  return min < 1 ? "just now" : min === 1 ? "a minute ago" : min < 60 ? `${min} minutes ago` : h < 24 ? (h === 1 ? "an hour ago" : `${h} hours ago`) : h < 48 ? "yesterday" : `${Math.round(h / 24)} days ago`;
};

/** The tally in words: "7 missed, 1 wrong", "7 missed", "1 wrong, 2 differ". */
const tallyOf = (missed: number, wrong: number, differ = 0, again = false) => [missed && `${missed} ${again ? "new" : "missed"}`, wrong && `${wrong} ${again ? "only in the old answer" : "wrong"}`, differ && `${differ} ${differ === 1 ? "differs" : "differ"}`].filter(Boolean).join(", ");

export function ResultsCheck({
  path,
  e,
  hide: hiding,
  onShowNames,
  after,
  again,
  onClose,
}: {
  path: string;
  e: DeskEpisode;
  /** The page's Hide names: counts only, nothing by hand. */
  hide: boolean;
  onShowNames: () => void;
  /** After a change: every desk read moves on. */
  after: () => Promise<unknown>;
  /** An episode looked up again (docs/design-round/look-again-shape.md): the sheet alone, open, comparing this new answer with what's
   *  in (`round:<id>`: it came home by link; `bot`: our bot looks now). Nothing has changed yet, and nothing does until it's chosen. */
  again?: string;
  onClose?: () => void;
}) {
  /** An answer carried home from ChatGPT brings the person back here with `?ask=<its run>`: the sheet opens on it. */
  const [home] = useState(() => (again || typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("ask")));
  const [open, setOpened] = useState(!!home || !!again);
  const setOpen = (o: boolean) => {
    setOpened(o);
    if (!o) onClose?.();
  };
  /** The new answer being compared: our bot's has a name of its own once it's in. */
  const token = useRef(again);
  /** Its write-up goes in too, unless it's unticked. */
  const [story, setStory] = useState(true);
  /** What only the games have, listed. */
  const [quiet, setQuiet] = useState(false);
  const [check, setCheck] = useState<{ data: Checked; at: number } | null>(null);
  const [busy, setBusy] = useState<"checking" | "sending" | null>(home || again ? "checking" : null);
  /** The question being carried to ChatGPT by hand: its run, its link, and whether its answer is still awaited. */
  const [carried, setCarried] = useState<{ run: string; link: string; waiting: boolean; refused: string | null } | null>(home ? { run: home, link: "", waiting: false, refused: null } : null);
  const [problem, setProblem] = useState<"failed" | "offline" | null>(null);
  const [note, setNote] = useState<string | null>(null);
  /** How each result should stand after Correct, where that's been said (a tick, a switch); else the check's own pick. */
  const [want, setWant] = useState<Map<string, boolean>>(new Map());
  /** Moments added by hand that the check never listed. */
  const [extra, setExtra] = useState<Moment[]>([]);
  const [tell, setTell] = useState(true);
  const [level, setLevel] = useState<Level>({ k: "list" });
  const [adding, setAdding] = useState(false);
  /** The AI's look, asked for from the sheet: minutes, while the list above it stays as it is. */
  const [asking, setAsking] = useState(false);
  /** Which of its two looks is being taken. */
  const [look, setLook] = useState(1);
  /** The row's Undo, once players were told: it asks first. */
  const [taking, setTaking] = useState(false);
  const [now, setNow] = useState(() => clock());
  const reading = useRef(0);
  /** For a third of a second after a check lands the button takes no tap: a thumb already on its way down isn't a decision. */
  const [armed, setArmed] = useState(true);
  useWakeLock(open && (busy !== null || asking));

  const sources = e.sources;
  const n = e.n;
  const data = check?.data ?? null;
  // Looked up again, the check says whether the viewer has seen the episode.
  const hide = again ? hiding && !data?.seen : hiding;
  // The last correction that still stands, from the page's own History: undone there or from the toast, the row follows.
  const last = e.history.find((h) => h.text.startsWith(`Episode ${n} corrected`));
  const corrected = last && !last.undone ? new Date(last.at).getTime() : null;

  const read = async (keep = false) => {
    const turn = ++reading.current;
    setBusy("checking");
    setProblem(null);
    try {
      const known = [...(check?.data.ai.looks ?? []), ...(carried && !carried.waiting ? [carried.run] : [])];
      const got = await deskGet<Checked>(token.current ? `${path}/check?again=${encodeURIComponent(token.current)}` : `${path}/check${known.length ? `?ask=${[...new Set(known)].join(",")}` : ""}`);
      if (turn !== reading.current) return;
      if (got.again) token.current = got.again;
      setCheck({ data: got, at: clock() });
      setArmed(false);
      setTimeout(() => setArmed(true), 350);
      if (!keep) {
        setWant(new Map());
        setExtra([]);
      }
    } catch (err) {
      if (turn === reading.current && again) setNote((err as Error).message);
      if (turn === reading.current) setProblem(typeof navigator !== "undefined" && navigator.onLine === false ? "offline" : "failed");
    } finally {
      if (turn === reading.current) setBusy(null);
    }
  };

  /** The chain's last link: our bot asked only what no source answers. Ticks and hand changes stay; its rows land at the list's end. */
  const askAi = async () => {
    if (asking || !data) return;
    const turn = ++reading.current;
    setAsking(true);
    // Two looks, one after the other: what both report is what's trusted (one late look alone never changes a game). A look
    // already counted (an answer carried home, a look from before) is one of the two.
    let looks = data.ai.looks;
    try {
      while (looks.length < 2 && turn === reading.current) {
        setLook(looks.length + 1);
        const got = await deskGet<Checked>(`${path}/check?ai=1${looks.length ? `&ask=${looks.join(",")}` : ""}`);
        if (turn !== reading.current) return;
        setCheck({ data: got, at: clock() });
        // It couldn't be asked, or there was nothing to ask: no second try by itself.
        if (got.ai.state !== "asked" || got.ai.looks.length <= looks.length) break;
        looks = got.ai.looks;
      }
    } catch {
      if (turn === reading.current) setCheck((c) => (c ? { ...c, data: { ...c.data, ai: { ...c.data.ai, state: "down" } } } : c));
    } finally {
      setAsking(false);
    }
  };

  /** The same look by hand: the question in codes, parked; ChatGPT opens on it, and its reply's link brings the answer home. */
  const askYourself = async () => {
    if (!data || asking) return;
    // Opened on the tap itself (a tab opened after the wait would be blocked), then pointed at ChatGPT.
    const tab = typeof window !== "undefined" ? window.open("", "_blank") : null;
    try {
      const out = await deskSend<{ run: string; code: string }>(`${path}/check`, { ask: true });
      const link = chatLink("chatgpt", `${window.location.origin}/b/${out.code}`);
      setCarried({ run: out.run, link, waiting: true, refused: null });
      if (tab) tab.location.href = link;
    } catch (err) {
      tab?.close();
      toast.quiet((err as Error).message);
    }
  };
  // While its answer is awaited, the ask is looked at every few seconds; when it's home, the check is read again with it.
  useEffect(() => {
    if (!open || !carried?.waiting) return;
    const run = carried.run;
    const t = setInterval(async () => {
      try {
        const st = await deskGet<{ answered: boolean; refused: string | null }>(`${path}/check?asked=${run}`);
        if (st.answered) {
          const got = await deskGet<Checked>(`${path}/check?ask=${[...new Set([...(check?.data.ai.looks ?? []), run])].join(",")}`);
          setCheck({ data: got, at: clock() });
          setCarried((c) => (c && c.run === run ? { ...c, waiting: false, refused: null } : c));
        } else if (st.refused) setCarried((c) => (c && c.run === run ? { ...c, refused: st.refused } : c));
      } catch {
        // A miss is only a miss: the next look tries again.
      }
    }, 4000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the looks already counted are read as the answer lands
  }, [open, carried?.waiting, carried?.run, path]);
  // Brought back by ChatGPT's link: the check is read once, with the answer it carried.
  useEffect(() => {
    if (!home && !again) return;
    const t = setTimeout(() => void read(), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arriving
  }, [home, again]);

  const openSheet = (fresh: boolean) => {
    setNow(clock());
    setTell(true);
    setNote(null);
    setLevel({ k: "list" });
    setAdding(false);
    setOpen(true);
    if (fresh || !data) void read();
  };

  // ---------- what the sheet holds ----------

  const all: Moment[] = useMemo(() => [...(data?.people.flatMap((p) => p.moments) ?? []), ...extra], [data, extra]);
  const wantOf = (m: Moment) => want.get(m.key) ?? (m.pick ? !m.inGames : m.inGames);
  /** Whether a fix changes it: in or out, or (a result both have) the new answer's way of telling it. */
  const takes = (m: Moment) => (m.mark === "differs" ? (want.get(m.key) ?? m.pick) : wantOf(m) !== m.inGames);
  const changes = all.filter(takes);
  const recap = data?.recap ?? null;
  const told = !!recap && story;
  /** Offered by the check and ticked by itself. */
  const agreed = all.filter((m) => m.pick);
  /** Marked, never ticked by itself: one source alone, a split, or decided by hand. */
  /** Looked up again: in the games, and the new answer says it didn't happen. It may have missed it, so it stays unless it's ticked
   *  (the user, 2026-12-15: "it's possible new research missed a small detail that was previously captured"). */
  const oldOnly = again ? all.filter((m) => m.mark === "wrong" && !m.exits) : [];
  const alone = all.filter((m) => !oldOnly.includes(m) && !m.pick && !m.byHand && !m.soft && (m.mark === "missed" || m.mark === "wrong" || m.mark === "split" || m.mark === "differs"));
  /** What rests on the AI's look alone and would go in: listed apart, where its answer lands, each the person's to tick. */
  const fromAi = all.filter((m) => m.soft && !m.byHand && (m.mark === "missed" || m.mark === "wrong" || m.mark === "split"));
  const byHand = all.filter((m) => !m.pick && !alone.includes(m) && !fromAi.includes(m) && !oldOnly.includes(m) && takes(m));
  /** In the games, and the new answer doesn't say either way: they stay. */
  const unsaid = again ? all.filter((m) => m.inGames && m.mark === "unchecked") : [];
  // Looked up again, the title counts every difference, ticked or not.
  const counted = again ? all.filter((m) => !m.clash) : agreed;
  const differ = counted.filter((m) => m.mark === "differs").length;
  const missed = counted.filter((m) => m.mark === "missed").length;
  const wrong = counted.filter((m) => m.mark === "wrong").length;
  const found = data ? data.sources.filter((s) => s.has) : [];
  /** The show's own sources that had the episode (the AI isn't one of them). */
  const own = found.filter((s) => !s.ai);
  const offered = agreed.filter((m) => !m.soft).length + byHand.length + alone.filter(takes).length + oldOnly.filter(takes).length + fromAi.filter((m) => m.pick || takes(m)).length;
  const unticked = agreed.some((m) => !takes(m));

  const flip = (m: Moment) => setWant((w) => new Map(w).set(m.key, m.mark === "differs" ? !takes(m) : !wantOf(m)));
  const peopleListed = useMemo(() => {
    if (!data) return [];
    const has = (name: string, mark?: string) => agreed.filter((m) => !m.soft).concat(byHand).some((m) => lower(m.name) === lower(name) && (!mark || m.mark === mark));
    const listed = data.people.filter((p) => has(p.name));
    // Anyone with a Wrong first, then the cast's own order: set when the check lands, never re-sorted by a tap.
    return [...listed.filter((p) => agreed.some((m) => lower(m.name) === lower(p.name) && m.mark === "wrong")), ...listed.filter((p) => !agreed.some((m) => lower(m.name) === lower(p.name) && m.mark === "wrong"))];
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the list's order follows the check and what was added by hand, not each tick
  }, [data, extra, byHand.length]);

  const send = async () => {
    if (!data || (!changes.length && !told) || busy) return;
    setBusy("sending");
    setNote(null);
    try {
      const out = await deskSend<{ changeId: string; text: string }>(`${path}/check`, {
        ...(data.again ? { again: data.again, take: changes.filter((m) => !m.byHand && (!m.inGames || m.mark === "differs")).map((m) => m.key), recap: told } : {}),
        add: changes.filter((m) => !m.inGames && (!data.again || m.byHand)).map((m) => ({ kind: m.kind, name: m.name, eventType: m.eventType, method: m.method, units: m.units, juryVotes: m.juryVotes, postMerge: m.byHand ? undefined : m.postMerge })),
        remove: changes.filter((m) => m.inGames && m.mark !== "differs").map((m) => m.factId),
        tell: data.finalPassed ? tell : false,
        sources: found.map((s) => s.name),
        version: data.version,
      });
      setOpen(false);
      setCheck(null);
      setWant(new Map());
      setExtra([]);
      await after();
      toast(out.text, {
        ms: data.holdMs,
        undo: async () => {
          try {
            await deskSend(`/changes/${out.changeId}/undo`, {});
            await after();
            toast(`Undone · Episode ${n} is as it was`);
          } catch (err) {
            toast.quiet((err as Error).message);
          }
        },
      });
    } catch (err) {
      if ((err as { status?: number }).status === 409 && /changed while/.test((err as Error).message)) {
        setNote((err as Error).message);
        await read(true);
      } else setNote(typeof navigator !== "undefined" && navigator.onLine === false ? "No connection. Nothing was changed." : "Couldn't correct it. Nothing changed.");
    } finally {
      setBusy((b) => (b === "sending" ? null : b));
    }
  };

  /** Looked up again, and left as it was: the new answer is done with. */
  const keep = async () => {
    if (data?.again) await deskSend(`${path}/check`, { again: data.again, keep: true }).catch(() => undefined);
    setOpen(false);
    await after();
    if (state !== "nothing") toast(`Episode ${n} is as it was`);
  };

  // ---------- the check row ----------

  /** Players heard of the correction: it wasn't a quiet one, and its notice's wait for the toast's Undo is over. */
  const heard = !!last && !/nobody told/.test(last.text) && clock() - new Date(last.at).getTime() > (data?.holdMs ?? 10_000) + 3000;
  const takeBack = async () => {
    if (!last?.id) return;
    setTaking(false);
    try {
      await deskSend(`/changes/${last.id}/undo`, {});
      await after();
      toast(`Undone · Episode ${n} is as it was`);
    } catch (err) {
      toast.quiet((err as Error).message);
    }
  };

  const waiting = !!data && data.state === "ready" && (agreed.length > 0 || changes.length > 0);
  const row: { title: string; line: string; act: string; must?: boolean; fresh: boolean } = corrected
    ? { title: `Episode ${n} corrected`, line: `Corrected ${agoOf(corrected, Math.max(now, corrected))}.`, act: "Check again", fresh: true }
    : !sources.length
      ? { title: "Change a result", line: `${e.season.name} has no sources of its own to check against.`, act: "Change a result", fresh: !data }
      : waiting
        ? { title: tallyOf(missed, wrong) || "Changes waiting", line: `Checked ${agoOf(check!.at, now)}. Nothing changed yet.`, act: "See them", fresh: false }
        : data?.state === "ready"
          ? { title: "Matches the sources", line: `Checked ${agoOf(check!.at, now)}.`, act: "Check again", fresh: true }
          : data?.state === "not-yet"
            ? { title: "Check the results", line: `The sources didn't have Episode ${n} ${agoOf(check!.at, now)}.`, act: "Check again", fresh: true }
            : { title: "Check the results", line: `Against ${andList(sources.map(named))}.`, act: "Check the results", fresh: !data };

  // ---------- the sheet ----------

  const person = level.k === "person" ? (data?.people.find((p) => lower(p.name) === lower(level.name)) ?? null) : null;
  const state: "checking" | "problem" | "none" | "not-yet" | "nothing" | "alone" | "found" =
    busy === "checking" || (!data && !problem) ? "checking" : problem && !data ? "problem" : data!.state === "none" ? "none" : data!.state === "not-yet" || data!.state === "failed" ? (data!.state === "failed" ? "problem" : "not-yet") : agreed.length || changes.length || recap || (again && (alone.length || oldOnly.length)) ? "found" : alone.length || fromAi.length ? "alone" : "nothing";

  const title: ReactNode =
    level.k === "person"
      ? level.name
      : level.k === "who" && state !== "checking"
        ? "Who?"
        : state === "none"
          ? "Change a result"
          : state === "checking"
          ? again === "bot" && !data ? `Our bot is looking up Episode ${n}` : again ? `Comparing Episode ${n}` : `Checking Episode ${n}`
          : state === "problem"
            ? "Couldn't check"
            : state === "not-yet"
              ? "Not there yet"
              : state === "nothing"
                ? again ? "Nothing's different" : "Nothing to fix"
                : state === "alone"
                  ? fromAi.length && !own.length
                    ? `${fromAi.length} from the AI`
                    : "Nothing the sources agree on"
                  : missed || wrong || differ
                    ? <Tally missed={missed} wrong={wrong} differ={differ} again={!!again} />
                    : changes.length ? "Changed by you" : recap ? "A new recap" : "Yours to decide";
  const subtitle = level.k === "person" ? `Episode ${n} · each switch is how it will stand` : level.k === "who" ? `Episode ${n}` : again ? (state === "nothing" ? `Episode ${n}` : `Episode ${n} · nothing has changed yet`) : `Episode ${n} · in every game on ${e.season.name}`;

  const back = level.k === "person" ? { label: "Back", onClick: () => (setAdding(false), setLevel(level.from === "who" ? { k: "who" } : { k: "list" })) } : level.k === "who" ? { label: "Back", onClick: () => setLevel({ k: "list" }) } : undefined;

  const canSend = (changes.length > 0 || told) && busy === null;
  const foot =
    level.k === "person" ? (
      <Btn tone="ink" wide data-check-done onClick={() => (setAdding(false), setLevel({ k: "list" }))}>
        Done
      </Btn>
    ) : state === "problem" || state === "not-yet" || state === "nothing" ? (
      <div className="flex min-h-[150px] flex-col justify-end border-t border-border pt-2.5">
        <Btn wide data-check-again onClick={() => (state === "nothing" ? (again ? void keep() : setOpen(false)) : void read())}>
          {state === "nothing" ? "Done" : state === "not-yet" ? "Check again" : "Try again"}
        </Btn>
      </div>
    ) : (
      <div data-check-foot className="flex min-h-[150px] flex-col justify-end border-t border-border pt-2.5">
        {state === "checking" ? (
          <div aria-hidden className="h-[52px] rounded-[3px] bg-secondary opacity-60" />
        ) : (
          <>
            {note ? (
              <p role="alert" className="pb-2.5 text-[14px] leading-snug">
                {note}
              </p>
            ) : data?.finalPassed ? (
              <button type="button" role="switch" aria-checked={tell} data-tell={tell ? "on" : "off"} onClick={() => setTell(!tell)} className="nd-press block min-h-[60px] w-full pb-1 text-left">
                <span className="flex items-center justify-between gap-3">
                  <b className="text-[16px]">Tell players</b>
                  <Switch on={tell} />
                </span>
                <small className="block h-[18px] truncate text-[13px] leading-[18px] text-muted-foreground">{tell ? `Everyone who has seen Episode ${n} gets one notice.` : "Nobody is told. Each game's History still shows it."}</small>
              </button>
            ) : (
              <p className="pb-2.5 text-[13px] leading-snug text-muted-foreground">Final results aren&apos;t out yet. Players just see the right ones.</p>
            )}
            <p className="h-5 text-[13px] leading-5 text-muted-foreground">
              {(!(changes.length || told) || unticked) && <span data-check-count>{changes.length ? `${changes.length} of ${offered} chosen` : "Nothing chosen."}</span>}
            </p>
            <Btn tone="must" wide disabled={!canSend || !armed} data-check-correct onClick={() => void send()} className={armed ? "" : "disabled:bg-chyron disabled:text-chyron-foreground"}>
              {busy === "sending" ? "Correcting…" : `Correct Episode ${n}`}
            </Btn>
          </>
        )}
      </div>
    );

  return (
    <>
      {!again && <div data-check-row={corrected ? "corrected" : waiting ? "waiting" : (data?.state ?? "idle")} className="mb-4 flex min-h-[84px] items-center gap-3 rounded-[4px] bg-card p-3.5">
        <span className="min-w-0 flex-1">
          <b className="type-caption block text-[19px] tracking-[0.02em]">{waiting && !corrected && (missed > 0 || wrong > 0) ? <Tally missed={missed} wrong={wrong} small /> : row.title}</b>
          <small className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">
            {row.line}
            {corrected && last?.undoable && last.id && (
              <>
                {" "}
                <button type="button" data-check-undo onClick={() => (heard ? setTaking(true) : void takeBack())} className="nd-press relative font-bold text-foreground underline decoration-input underline-offset-[3px] before:absolute before:-inset-x-3 before:-inset-y-3.5">
                  Undo
                </button>
              </>
            )}
          </small>
        </span>
        <Btn tone={waiting && !corrected ? "ink" : "optional"} data-check-open onClick={() => openSheet(row.fresh)} className="h-11 flex-none px-3.5 text-[14px]">
          {row.act}
        </Btn>
      </div>}

      <Sheet
        open={taking}
        onOpenChange={setTaking}
        title="Take the correction back?"
        subtitle={`Episode ${n} · every game goes back as it was`}
        foot={
          <Btn tone="ink" wide data-check-take-back onClick={() => void takeBack()}>
            Take it back
          </Btn>
        }
      >
        <p className="pb-2 text-[15px] leading-snug">Players were told about the correction, so they get one more notice saying their results changed again.</p>
      </Sheet>

      <Sheet open={open} onOpenChange={setOpen} tall title={<span data-check-title>{title}</span>} subtitle={subtitle} back={back} foot={foot}>
        <p aria-live="polite" className="sr-only">
          {state === "found" ? `Checked. ${tallyOf(missed, wrong, differ, !!again)}.` : state === "nothing" ? "Checked. Nothing to fix." : state === "not-yet" ? `The sources don't have Episode ${n} yet.` : ""}
        </p>
        <div data-check-state={level.k === "list" ? state : level.k} className="pb-2">
          {level.k === "person" ? (
            <PersonLevel
              name={level.name}
              photo={person?.photo ?? data?.people.find((p) => lower(p.name) === lower(level.name))?.photo ?? null}
              moments={all.filter((m) => lower(m.name) === lower(level.name))}
              events={data?.events ?? e.choices.events}
              sources={found}
              wantOf={(m) => (m.mark === "differs" ? takes(m) : wantOf(m))}
              flip={flip}
              again={!!again}
              adding={adding}
              setAdding={setAdding}
              add={(ev) => {
                const key = `event|${lower(level.name)}|${ev.id}`;
                setExtra((x) => [...x, { key, kind: "event", name: level.name, eventType: ev.id, label: ev.label, method: null, units: null, juryVotes: null, postMerge: false, factId: null, inGames: false, locked: false, yes: [], no: [], mark: "unchecked", pick: false, soft: false, theirUnits: null, theirMethod: null, byHand: true }]);
                setWant((w) => new Map(w).set(key, true));
              }}
            />
          ) : level.k === "who" && state !== "checking" ? (
            <>
              <ul className="grid grid-cols-2 gap-2">
                {(data?.people ?? []).map((p) => (
                  <li key={p.name}>
                    <button type="button" data-who={p.name} onClick={() => setLevel({ k: "person", name: p.name, from: "who" })} className="nd-press flex h-[112px] w-full flex-col items-center gap-2 rounded-[4px] bg-secondary px-2 pt-3 text-center">
                      <Face src={p.photo} name={p.name} className="size-14 flex-none rounded-[3px]" />
                      <b className="line-clamp-2 text-[14px] leading-tight">{p.name}</b>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              {state !== "nothing" && !again && <SourcesLine names={sources} data={data} lit={state !== "checking" && !!data} />}
              {state === "problem" && <p className="pt-4 text-[15px] leading-snug">{problem === "offline" ? "No connection. Nothing was changed." : again ? (note ?? "Couldn't compare it. Nothing was changed.") : "The sources didn't answer. Nothing was changed."}</p>}
              {state === "checking" && again === "bot" && <p className="pt-1 text-[15px] leading-snug text-muted-foreground">It reads the web for the whole episode, about 3 minutes. Keep this open: what&apos;s different lands here.</p>}
              {state === "not-yet" && <p className="pt-4 text-[15px] leading-snug">The sources don&apos;t have Episode {n}. They usually do a few hours after it airs.</p>}
              {state === "nothing" && (
                <div className="flex flex-col items-center gap-3 pb-2 pt-10 text-center">
                  <span aria-hidden className="grid size-16 place-items-center rounded-full bg-secondary">
                    <Check className="size-8" strokeWidth={2.5} />
                  </span>
                  <p className="max-w-[30ch] text-[15px] leading-snug">
                    {again ? "The new answer matches what's in." : `Episode ${n} matches ${andList(found.map((s) => named(s.name)))}.`}
                  </p>
                </div>
              )}
              {(state === "found" || state === "alone") &&
                (hide ? (
                  <Hidden again={!!again} missed={missed} wrong={wrong} differ={differ} alone={alone.length} onShowNames={onShowNames} />
                ) : (
                  <>
                    {state === "found" && (missed > 0 || wrong > 0 || differ > 0) && <p className="pb-2.5 pt-3 text-[13px] leading-snug text-muted-foreground">{again ? "Crossed out won\u2019t be in the games. Tap to switch." : "Missed goes in. Wrong comes out."}</p>}
                    <div className="flex flex-col gap-2.5">
                      {peopleListed.map((p) => {
                        const rows = [...agreed.filter((m) => !m.soft), ...byHand].filter((m) => lower(m.name) === lower(p.name)).sort((a, b) => Number(b.mark === "wrong") - Number(a.mark === "wrong"));
                        return (
                          <section key={p.name} data-check-person={p.name} className="overflow-hidden rounded-[4px] bg-secondary">
                            <button
                              type="button"
                              aria-label={`${p.name}, ${plainCount(rows)}. Opens their results`}
                              onClick={() => setLevel({ k: "person", name: p.name, from: "list" })}
                              className="nd-press flex min-h-[56px] w-full items-center gap-3 px-3 py-2 text-left"
                            >
                              <Face src={p.photo} name={p.name} className="size-10 flex-none rounded-[3px]" />
                              <b className="type-caption min-w-0 flex-1 text-[19px] tracking-[0.02em]">{p.name}</b>
                              <ChevronRight aria-hidden className="size-5 flex-none text-muted-foreground" />
                            </button>
                            {rows.map((m) => (
                              <TickRow key={m.key} m={m} on={takes(m)} total={own.length} onClick={() => flip(m)} again={!!again} />
                            ))}
                          </section>
                        );
                      })}
                    </div>
                    {fromAi.length > 0 && (
                      <>
                        <div className="flex min-h-11 items-end justify-between gap-3 pb-2 pt-4">
                          <h3 className="type-caption text-[15px] tracking-[0.05em] text-muted-foreground">From the AI alone</h3>
                          <button
                            type="button"
                            data-check-ai-all
                            onClick={() => {
                              const every = fromAi.every((m) => wantOf(m) !== m.inGames);
                              setWant((w) => {
                                const next = new Map(w);
                                for (const m of fromAi) next.set(m.key, every ? m.inGames : !m.inGames);
                                return next;
                              });
                            }}
                            className="nd-press -my-2 inline-flex min-h-11 items-center text-[14px] font-bold underline decoration-input underline-offset-[3px]"
                          >
                            {fromAi.every((m) => wantOf(m) !== m.inGames) ? "Untick all" : "Tick all"}
                          </button>
                        </div>
                        <section data-check-ai-rows className="overflow-hidden rounded-[4px] bg-secondary">
                          {fromAi.map((m) => (
                            <TickRow key={m.key} m={m} on={wantOf(m) !== m.inGames} total={own.length} onClick={() => flip(m)} withName why={whyAi(m, data?.ai.looks.length ?? 0)} />
                          ))}
                        </section>
                      </>
                    )}
                    {alone.length > 0 && (
                      <>
                        <h3 className="type-caption pb-2 pt-6 text-[15px] tracking-[0.05em] text-muted-foreground">{again ? "Yours to decide" : "Left alone"}</h3>
                        <section data-check-alone className="overflow-hidden rounded-[4px] bg-secondary">
                          {alone.map((m) => (
                            <TickRow key={m.key} m={m} on={takes(m)} total={own.length} onClick={() => flip(m)} withName why={whyAlone(m, own.length)} again={!!again} />
                          ))}
                        </section>
                      </>
                    )}
                    {oldOnly.length > 0 && (
                      <>
                        <h3 className="type-caption pt-6 text-[15px] tracking-[0.05em] text-muted-foreground">Only in the old answer</h3>
                        <p className="pb-2 pt-1 text-[13px] leading-snug text-muted-foreground">The new one doesn&apos;t have {oldOnly.length === 1 ? "it" : "them"}. It may have missed {oldOnly.length === 1 ? "it" : "them"}. {oldOnly.length === 1 ? "It stays" : "They stay"} unless you tick.</p>
                        <section data-check-old className="overflow-hidden rounded-[4px] bg-secondary">
                          {oldOnly.map((m) => (
                            <TickRow key={m.key} m={m} on={takes(m)} total={own.length} onClick={() => flip(m)} withName why={takes(m) ? "Comes out" : m.locked ? "Stays · set by hand" : "Stays"} again />
                          ))}
                        </section>
                      </>
                    )}
                    {recap && <RecapRow was={recap.was} now={recap.now} on={story} flip={() => setStory(!story)} />}
                    {unsaid.length > 0 && (
                      <section data-check-unsaid className="mt-6 overflow-hidden rounded-[4px] bg-secondary">
                        <button type="button" aria-expanded={quiet} onClick={() => setQuiet(!quiet)} className="nd-press flex min-h-[60px] w-full items-center gap-3 px-3 py-2 text-left">
                          <span className="min-w-0 flex-1">
                            <b className="block text-[16px]">Not mentioned · {unsaid.length}</b>
                            <small className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">In the games, and the new answer doesn&apos;t say. They stay.</small>
                          </span>
                          <ChevronDown aria-hidden className={`size-5 flex-none text-muted-foreground motion-safe:transition-transform ${quiet ? "rotate-180" : ""}`} />
                        </button>
                        {quiet &&
                          unsaid.map((m) => (
                            <button key={m.key} type="button" onClick={() => setLevel({ k: "person", name: m.name, from: "list" })} className="nd-press flex min-h-[48px] w-full items-center justify-between gap-3 border-t border-background/70 px-3 py-2 text-left text-[15px]">
                              <span className="min-w-0">
                                {m.name} · {short(m.label)}
                              </span>
                              <ChevronRight aria-hidden className="size-4 flex-none text-muted-foreground" />
                            </button>
                          ))}
                      </section>
                    )}
                    <p className="pb-1 pt-5 text-[13px] leading-snug text-muted-foreground">{again ? "Everything else matches." : "Everything else matches, or the sources don\u2019t say."}</p>
                    {again && (
                      <button type="button" data-check-keep onClick={() => void keep()} className="nd-press inline-flex min-h-11 items-center text-[14px] font-bold underline decoration-input underline-offset-[3px]">
                        Keep it all as it was
                      </button>
                    )}
                  </>
                ))}
              {state === "none" && <p className="pt-1 text-[15px] leading-snug">{e.season.name} has no sources of its own to check against.</p>}
              {state !== "checking" && !!data && (data.uncovered > 0 || data.ai.state !== "off") && (
                <AiPanel ai={data.ai} asking={asking} look={look} carried={carried} uncovered={data.uncovered} whole={!own.length} found={fromAi.length} onAsk={() => void askAi()} onYourself={() => void askYourself()} />
              )}
              {state !== "checking" && !hide && !!data && (
                <button type="button" data-check-yourself onClick={() => setLevel({ k: "who" })} className={`nd-press mt-2 flex min-h-[52px] w-full items-center justify-between gap-3 border-t border-border text-left text-[15px] ${state === "nothing" ? "font-medium text-muted-foreground" : "font-bold"}`}>
                  Change something yourself
                  <ChevronRight aria-hidden className="size-5 flex-none text-muted-foreground" />
                </button>
              )}
            </>
          )}
        </div>
      </Sheet>
    </>
  );
}

/** A moment's name without its bracketed gloss ("Voted with the majority (voted for who went home)"): the list is glanced down. */
const short = (label: string) => label.replace(/\s*\([^)]*\)\s*$/, "");

const plainCount = (rows: Moment[]) => {
  const w = rows.filter((m) => m.mark === "wrong" && m.pick).length;
  const mi = rows.filter((m) => m.mark === "missed" && m.pick).length;
  return tallyOf(mi, w) || `${rows.length} changed by you`;
};

/** How many of the AI's looks say so: two that agree are ticked, one alone isn't. */
const whyAi = (m: Moment, looks: number) => {
  const said = m.inGames ? m.no.length : m.yes.length;
  return m.mark === "split" ? "The AI's looks disagree" : looks < 2 ? "One AI look" : said >= looks ? (looks === 2 ? "Both AI looks" : `All ${looks} AI looks`) : `${said} of ${looks} AI looks`;
};

const whyAlone = (m: Moment, total: number) =>
  m.exits ? `The answers disagree on who left: this is the ${m.inGames ? "old" : "new"} one. ${m.inGames ? "Tick to take it out" : "Tick to put it in"}` : m.clash ? `The new answer says both, that they left and that they didn't${m.inGames ? "" : `. Ticked, they go in as ${m.method}`}` : m.locked ? "Set by hand" : m.mark === "split" ? `Sources disagree: ${m.yes.length} ${m.yes.length === 1 ? "says" : "say"} it happened, ${m.no.length} ${m.no.length === 1 ? "says" : "say"} it didn't` : total > 1 ? "1 source only" : "";

/** "7 missed, 1 wrong", each number beside the sign its rows carry: the title is the key to the list. */
function Tally({ missed, wrong, differ = 0, small, again }: { missed: number; wrong: number; differ?: number; small?: boolean; again?: boolean }) {
  const box = small ? "size-[18px]" : "size-[22px]";
  const sign = small ? "size-3" : "size-4";
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {missed > 0 && (
        <span className="inline-flex items-center gap-1.5">
          <i aria-hidden className={`grid ${box} place-items-center rounded-[3px] outline-[1.5px] -outline-offset-[1.5px] outline-foreground/70`}>
            <Plus className={sign} strokeWidth={3} />
          </i>
          {missed} {again ? "new" : "missed"}
        </span>
      )}
      {!again && wrong > 0 && (
        <span className="inline-flex items-center gap-1.5">
          <i aria-hidden className={`grid ${box} place-items-center rounded-[3px] bg-foreground text-background`}>
            <X className={sign} strokeWidth={3} />
          </i>
          {wrong} wrong
        </span>
      )}
      {differ > 0 && (
        <span className="inline-flex items-center gap-1.5">
          <i aria-hidden className={`grid ${box} place-items-center rounded-[3px] bg-foreground/25`}>
            <ArrowLeftRight className={sign} strokeWidth={3} />
          </i>
          {differ} {differ === 1 ? "differs" : "differ"}
        </span>
      )}
      {again && wrong > 0 && (
        <span className="inline-flex items-center gap-1.5">
          <i aria-hidden className={`grid ${box} place-items-center rounded-[3px] bg-background`}>
            <History className={sign} strokeWidth={2.5} />
          </i>
          {wrong} old only
        </span>
      )}
    </span>
  );
}

/** MISSED: hollow, a plus (not in the games yet). WRONG: solid, a cross (in them now). BY YOU: quiet. One column down the list's left edge. */
function Mark({ m, on, again }: { m: Moment; on: boolean; again?: boolean }) {
  const kind = m.mark === "differs" ? "differs" : m.byHand || (m.mark !== "missed" && m.mark !== "wrong" && m.mark !== "split") ? "you" : m.mark === "split" ? (m.inGames ? "wrong" : "missed") : m.mark;
  const adds = !m.inGames;
  // Looked up again: where it comes from, never who's right.
  if (again && (kind === "missed" || kind === "wrong"))
    return (
      <span data-mark={adds ? "new" : "old"} className={`type-caption inline-flex h-[22px] w-[84px] flex-none items-center justify-center gap-1 rounded-[3px] text-[13px] tracking-[0.05em] ${adds ? "outline-[1.5px] -outline-offset-[1.5px] outline-foreground/70" : "bg-background"}`}>
        {adds ? <Plus aria-hidden className="size-3" strokeWidth={3.5} /> : <History aria-hidden className="size-3" strokeWidth={3} />}
        {adds ? "New" : "Old only"}
        <span className="sr-only">{on ? "" : " (not chosen)"}</span>
      </span>
    );
  return (
    <span
      data-mark={kind}
      className={`type-caption inline-flex h-[22px] w-[84px] flex-none items-center justify-center gap-1 rounded-[3px] text-[13px] tracking-[0.05em] ${
        kind === "wrong" ? "bg-foreground text-background" : kind === "missed" ? "outline-[1.5px] -outline-offset-[1.5px] outline-foreground/70" : kind === "differs" ? "bg-foreground/25" : "bg-background text-muted-foreground"
      }`}
    >
      {kind === "differs" ? <ArrowLeftRight aria-hidden className="size-3" strokeWidth={3.5} /> : adds ? <Plus aria-hidden className="size-3" strokeWidth={3.5} /> : <X aria-hidden className="size-3" strokeWidth={3.5} />}
      {kind === "differs" ? "Differs" : kind === "you" ? "By you" : kind === "wrong" ? "Wrong" : "Missed"}
      <span className="sr-only">{on ? "" : " (not chosen)"}</span>
    </span>
  );
}

/** What a result both have was, and what the new answer says: "Other now, Left the Game in the new one". */
const wasNow = (m: Moment) => [m.theirMethod ? `${m.method} now, ${m.theirMethod} in the new one` : null, m.theirUnits != null ? `${m.units ?? 1} now, ${m.theirUnits} in the new one` : null].filter(Boolean).join(" · ");

/** What won't be in the games, crossed out. */
const Gone = ({ children }: { children: ReactNode }) => <s className="font-semibold text-muted-foreground decoration-foreground/70 decoration-2">{children}</s>;

/**
 * Looked up again, a row shows how it will stand, ticked or not (the user, 2026-12-15: "so it's clear to the user what the staying
 * result is whether a box is checked or not"): what will be in the games is bright, what won't is crossed out. "Murdered" crossed out, then "→ Banished".
 */
function Stands({ m, on, withName }: { m: Moment; on: boolean; withName?: boolean }) {
  const name = withName ? `${m.name} · ` : "";
  if (m.mark !== "differs") return <>{name}{(m.inGames ? on : !on) ? <Gone>{short(m.label)}</Gone> : short(m.label)}</>;
  const byMethod = m.theirMethod != null;
  const was = byMethod ? short(m.label) : String(m.units ?? 1);
  const next = byMethod ? short(m.theirMethod!) : String(m.theirUnits);
  return (
    <>
      {name}
      {!byMethod && `${short(m.label)} · `}
      {on ? <Gone>{was}</Gone> : was} <span aria-label="to">→</span> {on ? next : <Gone>{next}</Gone>}
    </>
  );
}

/** The new write-up beside the one there: ticked, it goes in. */
function RecapRow({ was, now, on, flip }: { was: string | null; now: string; on: boolean; flip: () => void }) {
  return (
    <>
      <h3 className="type-caption pb-2 pt-6 text-[15px] tracking-[0.05em] text-muted-foreground">What happened</h3>
      <section className="overflow-hidden rounded-[4px] bg-secondary">
        <button type="button" role="checkbox" aria-checked={on} data-check-recap onClick={flip} className="nd-press flex min-h-[56px] w-full items-start gap-3 px-3 py-3 text-left">
          <span className={`min-w-0 flex-1 motion-safe:transition-opacity ${on ? "" : "opacity-60"}`}>
            <b className="block text-[13px] text-muted-foreground">{on ? "The new recap · goes in" : "The new recap · left out"}</b>
            <span className="mt-0.5 block text-[15px] leading-snug">{now}</span>
          </span>
          <span aria-hidden className={`grid size-6 flex-none place-items-center rounded-[3px] outline-[1.5px] -outline-offset-[1.5px] ${on ? "bg-foreground/10 outline-foreground/70" : "outline-foreground/50"}`}>
            {on && <Check className="size-4" strokeWidth={3.5} />}
          </span>
        </button>
        <p className={`border-t border-background/70 px-3 py-3 text-[15px] leading-snug motion-safe:transition-opacity ${on ? "opacity-60" : ""}`}>
          <b className="block text-[13px] text-muted-foreground">{!was ? "The one there now" : on ? "The one there now · replaced" : "The one there now · stays"}</b>
          {was ?? "There isn't one yet."}
        </p>
      </section>
    </>
  );
}

/** One marked moment: the whole row is its tick. Unticked it dims and keeps its place and its height. */
function TickRow({ m, on, total, onClick, withName, why, again }: { m: Moment; on: boolean; total: number; onClick: () => void; withName?: boolean; why?: string; again?: boolean }) {
  const said = m.inGames ? m.no.length : m.yes.length;
  const extras = m.mark === "differs" ? [why].filter(Boolean) : [
    m.units != null && m.units > 1 ? `${m.units} votes` : null,
    why || (!m.byHand && m.pick && !m.soft && said < total ? (said === 1 ? "1 source" : `${said} of ${total} sources`) : null),
    m.byHand || (!m.pick && !why && m.mark !== "missed" && m.mark !== "wrong") ? (m.inGames ? "Comes out" : "Goes in") : null,
  ].filter(Boolean);
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      aria-label={m.mark === "differs" ? `Differs. ${m.name}, ${m.label}. ${wasNow(m)}. ${on ? "The new one" : "The old one"} will stand.` : `${again ? (m.inGames ? "Only in the old answer" : "New") : m.inGames ? "Wrong" : "Missed"}. ${m.name}, ${m.label}. ${again && m.inGames && !on ? "Stays" : m.inGames ? "Comes out" : "Goes in"}.`}
      data-check-row-key={m.key}
      onClick={onClick}
      className="nd-press flex min-h-[56px] w-full items-center gap-3 border-t border-background/70 px-3 py-2 text-left"
    >
      <span className={`flex min-w-0 flex-1 items-center gap-3 motion-safe:transition-opacity ${on || again ? "" : "opacity-60"}`}>
        <Mark m={m} on={on} again={again} />
        <span className="min-w-0 flex-1">
          <b className="block text-[16px] leading-tight">{again ? <Stands m={m} on={on} withName={withName} /> : withName ? `${m.name} · ${short(m.label)}` : short(m.label)}</b>
          {extras.length > 0 && <small className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{extras.join(" · ")}</small>}
        </span>
      </span>
      <span aria-hidden className={`grid size-6 flex-none place-items-center rounded-[3px] outline-[1.5px] -outline-offset-[1.5px] ${on ? "bg-foreground/10 outline-foreground/70" : "outline-foreground/50"}`}>
        {on && <Check className="size-4" strokeWidth={3.5} />}
      </span>
    </button>
  );
}

function Switch({ on }: { on: boolean }) {
  return (
    <span aria-hidden className={`relative h-[30px] w-[52px] flex-none rounded-full motion-safe:transition-colors ${on ? "bg-foreground" : "bg-secondary outline-1 -outline-offset-1 outline-input"}`}>
      <i className={`absolute top-[3px] size-6 rounded-full motion-safe:transition-[left] ${on ? "left-[25px] bg-background" : "left-[3px] bg-muted-foreground"}`} />
    </span>
  );
}

/** The sources, by name: dim while they're being read, lit when they've answered; one that hasn't got the episode says so. */
function SourcesLine({ names, data, lit }: { names: string[]; data: Checked | null; lit: boolean }) {
  if (!names.length) return null;
  const not = lit && data ? data.sources.filter((s) => !s.has) : [];
  const some = lit && data ? data.sources.some((s) => s.has) : false;
  const ordered = [...names].sort((x, y) => Number(/^[a-z]/.test(x)) - Number(/^[a-z]/.test(y)));
  return (
    <p data-check-sources className="text-[13px] leading-snug text-muted-foreground">
      Against{" "}
      {ordered.map((s, i) => {
        const has = !!data && data.sources.find((x) => x.name === s)?.has !== false;
        return (
          <span key={s}>
            {/ Wiki$/.test(s) ? "the " : ""}
            <b className={`font-bold motion-safe:transition-opacity ${lit && has ? "text-foreground" : "opacity-50"}`}>{s}</b>
            {i < ordered.length - 2 ? ", " : i === ordered.length - 2 ? " and " : "."}
          </span>
        );
      })}
      {some && not.length > 0 && ` ${andList(not.map((s) => s.name))} ${not.length === 1 ? "doesn't" : "don't"} have it yet.`}
    </p>
  );
}

/** The chain's last link: an AI asked only what no source answers, by our bot or by the person carrying the question to
 *  ChatGPT themselves (the user, 2026-12-14: "an optional manual way, even for admins"). Its answer lands just above. */
function AiPanel({
  ai,
  asking,
  look,
  carried,
  uncovered,
  whole,
  found,
  onAsk,
  onYourself,
}: {
  ai: Checked["ai"];
  asking: boolean;
  look: number;
  carried: { link: string; waiting: boolean; refused: string | null } | null;
  uncovered: number;
  whole: boolean;
  found: number;
  onAsk: () => void;
  onYourself: () => void;
}) {
  const waiting = !!carried?.waiting;
  const done = ai.state === "asked" && ai.looks.length >= 2;
  /** One look is in (the bot's, or an answer carried home): a second is what makes it count. */
  const one = ai.state === "asked" && ai.looks.length === 1;
  const failed = ai.state === "down" || ai.state === "unread";
  const title = asking
    ? `Asking the AI, look ${look} of 2`
    : waiting
      ? carried?.refused
        ? "That answer can't be used"
        : "Waiting for ChatGPT's link"
      : done
        ? found
          ? "The AI was asked twice"
          : "The AI found nothing more"
        : one
          ? "One AI look is in"
        : ai.state === "unread"
          ? "The AI's answer couldn't be read"
          : ai.state === "down"
            ? "Our bot can't be asked right now"
            : whole
              ? "Ask an AI to check it"
              : "Ask an AI about the rest";
  const line = asking
    ? "It's reading the web. Two looks, about 5 minutes; the list above stays as it is."
    : waiting
      ? carried?.refused === "not-found"
        ? "ChatGPT couldn't find the episode. Ask it again later."
        : carried?.refused
          ? "Part of it was missing or mixed up, so nothing was taken. Ask again."
          : "Send the question there, then tap the link it gives you. The answer lands here."
      : done
        ? found
          ? "What both looks report is ticked above. What one reports is listed, unticked."
          : whole
            ? "It read the web for the episode and agrees with what's in the games."
            : `It was asked the ${uncovered === 1 ? "one question" : `${uncovered} questions`} the sources don't answer.`
        : one
          ? "A second look that agrees is what ticks a result. Ask again, either way."
          : failed
            ? "Nothing was changed. Try again, or ask ChatGPT yourself."
          : whole
              ? "It reads the web for the whole episode. Our bot looks twice, about 5 minutes; or carry the question to ChatGPT yourself."
              : `The sources don't answer ${uncovered === 1 ? "one of this show's questions" : `${uncovered} of this show's questions`}. Our bot looks twice, about 5 minutes; or carry it to ChatGPT yourself.`;
  return (
    <div data-check-ai={asking ? "asking" : waiting ? "waiting" : ai.state} className="mt-5 min-h-[132px] rounded-[4px] bg-secondary p-3">
      <div className="flex items-start gap-3">
        <span className="min-w-0 flex-1">
          <b className="block text-[16px] leading-tight">{title}</b>
          <small className="mt-1 block text-[13px] leading-snug text-muted-foreground">{line}</small>
        </span>
        {(asking || (waiting && !carried?.refused)) && <span aria-hidden className="mt-0.5 size-5 flex-none animate-spin rounded-full border-[2.5px] border-current border-t-transparent motion-reduce:animate-none" />}
      </div>
      {!asking && !done && (
        <div className="mt-3 flex gap-2">
          {waiting && carried?.link && !carried.refused ? (
            <a data-check-open-chatgpt href={carried.link} target="_blank" rel="noopener noreferrer" className="nd-press flex h-11 flex-1 items-center justify-center rounded-[3px] bg-card px-3 text-[14px] font-bold outline-1 -outline-offset-1 outline-input">
              Open ChatGPT again
            </a>
          ) : (
            <>
              {ai.can && !waiting && (
                <Btn data-check-ask-ai onClick={onAsk} className="h-11 flex-1 bg-card px-3 text-[14px]">
                  {failed ? "Try our bot again" : one ? "Our bot, once more" : "Ask our bot"}
                </Btn>
              )}
              <Btn data-check-ask-yourself onClick={onYourself} className="h-11 flex-1 bg-card px-3 text-[14px]">
                {waiting ? "Ask again" : "Ask ChatGPT yourself"}
              </Btn>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** Names hidden: a count for each kind, wearing the list's own marks. */
function Hidden({ missed, wrong, differ = 0, alone, again, onShowNames }: { again?: boolean; missed: number; wrong: number; differ?: number; alone: number; onShowNames: () => void }) {
  const rows: [string, number, ReactNode][] = [
    ...(again ? [] : [["Wrong", wrong, <X key="x" className="size-4" strokeWidth={3} />] as [string, number, ReactNode]]),
    [again ? "New" : "Missed", missed, <Plus key="p" className="size-4" strokeWidth={3} />],
    ["Differs", differ, <ArrowLeftRight key="d" className="size-4" strokeWidth={3} />],
    ...(again ? [["Old only", wrong, <History key="o" className="size-4" strokeWidth={2.5} />] as [string, number, ReactNode]] : []),
    [again ? "Yours to decide" : "Left alone", alone, null],
  ];
  return (
    <>
      <p className="pb-2.5 pt-3 text-[13px] text-muted-foreground">{again ? "New goes in. Differs is changed to the new one. Old only stays." : "Missed goes in. Wrong comes out."}</p>
      <section data-check-hidden className="overflow-hidden rounded-[4px] bg-secondary">
        {rows
          .filter(([, c]) => c > 0)
          .map(([label, c, icon], i) => (
            <div key={label} className={`flex min-h-[60px] items-center gap-3 px-3 ${i ? "border-t border-background/70" : ""}`}>
              <i aria-hidden className={`grid size-[26px] flex-none place-items-center rounded-[3px] ${label === "Wrong" ? "bg-foreground text-background" : label === "Missed" || label === "New" ? "outline-[1.5px] -outline-offset-[1.5px] outline-foreground/70" : label === "Differs" ? "bg-foreground/25" : "bg-background"}`}>
                {icon}
              </i>
              <b className="flex-1 text-[16px]">{label}</b>
              <span className="type-num type-caption text-[26px]">{c}</span>
            </div>
          ))}
      </section>
      <button type="button" data-check-show-names onClick={onShowNames} className="mt-3 inline-flex min-h-11 items-center text-[14px] font-bold underline decoration-input underline-offset-[3px]">
        Show names
      </button>
      <p className="text-[13px] leading-snug text-muted-foreground">Show names to change one yourself.</p>
    </>
  );
}

/** One person: their moments in play, each a switch set to how it will stand; Add a moment opens the rest of the show's list below. */
function PersonLevel({
  name,
  photo,
  moments,
  events,
  sources,
  wantOf,
  flip,
  again,
  adding,
  setAdding,
  add,
}: {
  again?: boolean;
  name: string;
  photo: string | null;
  moments: Moment[];
  events: { id: string; label: string }[];
  sources: { id: string; name: string }[];
  wantOf: (m: Moment) => boolean;
  flip: (m: Moment) => void;
  adding: boolean;
  setAdding: (on: boolean) => void;
  add: (ev: { id: string; label: string }) => void;
}) {
  const nameOf = (id: string) => named(sources.find((s) => s.id === id)?.name ?? id);
  const said = (m: Moment) => {
    if (m.byHand) return "Added by you.";
    if (!sources.length) return m.inGames ? "In the games now." : "";
    const quiet = sources.filter((s) => !m.yes.includes(s.id) && !m.no.includes(s.id)).map((s) => named(s.name));
    const parts = [
      m.yes.length ? `${andList(m.yes.map(nameOf))} ${m.yes.length === 1 ? "says" : "say"} it happened.` : null,
      m.no.length ? `${andList(m.no.map(nameOf))} ${m.no.length === 1 ? "says" : "say"} it didn't.` : null,
      quiet.length && (m.yes.length || m.no.length) ? `${andList(quiet)} ${quiet.length === 1 ? "doesn't" : "don't"} say.` : null,
    ].filter(Boolean);
    return parts.map((p) => sentence(p as string)).join(" ") || "The sources don't say.";
  };
  // One added by hand stays where it was tapped while the list is open (nothing jumps under the thumb); it's with the rest after.
  const hand = new Map(moments.filter((m) => m.byHand).map((m) => [m.eventType, m]));
  const top = moments.filter((m) => !m.byHand || (!adding && wantOf(m)));
  const inPlay = new Set(moments.filter((m) => m.kind === "event" && !m.byHand).map((m) => m.eventType));
  const rest = events.filter((ev) => !inPlay.has(ev.id));
  return (
    <>
      <div className="flex items-center gap-3 pb-3">
        <Face src={photo} name={name} className="size-14 flex-none rounded-[3px]" />
        <p className="text-[13px] leading-snug text-muted-foreground">Nothing changes until you correct the episode.</p>
      </div>
      {top.length > 0 ? (
        <section data-check-moments className="overflow-hidden rounded-[4px] bg-secondary">
          {top.map((m, i) => {
            const on = wantOf(m);
            const fixed = m.kind !== "event" && !m.inGames;
            return (
              <button
                key={m.key}
                type="button"
                role="switch"
                aria-checked={on}
                disabled={fixed}
                data-moment={m.key}
                onClick={() => flip(m)}
                className={`nd-press flex min-h-[64px] w-full items-center gap-3 px-3 py-2.5 text-left ${i ? "border-t border-background/70" : ""}`}
              >
                <span className="min-w-0 flex-1">
                  {(m.mark === "differs" ? on : on !== m.inGames) && (
                    <span className="mb-1.5 block">
                      <Mark m={m} on again={again} />
                    </span>
                  )}
                  <b className="block text-[16px] leading-tight">
                    {again ? <Stands m={m} on={m.mark === "differs" ? on : on !== m.inGames} /> : m.label}
                    {!(again && m.theirUnits != null) && m.units != null && m.units > 1 ? ` · ${m.units} votes` : ""}
                  </b>
                  <small className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">
                    {m.mark === "differs" ? `On takes the new one.` : on !== m.inGames ? `${m.inGames ? "Comes out" : "Goes in"}. ` : ""}
                    {m.mark === "differs" ? "" : said(m)}
                    {m.mark !== "differs" && m.theirUnits != null ? ` The sources count ${m.theirUnits}; the games have ${m.units}.` : ""}
                    {m.mark !== "differs" && m.theirMethod ? ` The sources say ${m.theirMethod}.` : ""}
                  </small>
                </span>
                <Switch on={on} />
              </button>
            );
          })}
        </section>
      ) : (
        <p className="rounded-[4px] bg-secondary p-3.5 text-[14px] text-muted-foreground">Nothing in the games for {name.split(" ")[0]} in this episode.</p>
      )}
      <button type="button" aria-expanded={adding} data-add-moment onClick={() => setAdding(!adding)} className="nd-press mt-3 flex min-h-[52px] w-full items-center gap-2.5 text-left text-[15px] font-bold">
        <Plus aria-hidden className="size-5" />
        Add a moment
      </button>
      {adding && (
        <section data-check-rest className="overflow-hidden rounded-[4px] bg-secondary">
          {rest.map((ev, i) => {
            const mine = hand.get(ev.id);
            const on = !!mine && wantOf(mine);
            return (
              <button key={ev.id} type="button" role="switch" aria-checked={on} data-add={ev.id} onClick={() => (mine ? flip(mine) : add(ev))} className={`nd-press flex min-h-[52px] w-full items-center gap-3 px-3 py-2 text-left ${i ? "border-t border-background/70" : ""}`}>
                <span className="min-w-0 flex-1 text-[15px] leading-tight">
                  {ev.label}
                  {on && <small className="block text-[13px] text-muted-foreground">Added by you</small>}
                </span>
                <Switch on={on} />
              </button>
            );
          })}
        </section>
      )}
    </>
  );
}
