"use client";

// Their own words, made into a game: our describer's one turn (couch/gallery-bold/ai-jobs.ts keeps the ask going if they leave), then the game on its own page like any other. This is what's
// up till then: the wait, which of a few they meant, and what to do where there's no game in the words or nobody to read them.
import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import type { Base, Spec } from "@/lib/game/start-gallery/index.js";
import type { WallKind } from "@/lib/game/start-gallery/wall.js";
import type { GameWordsResult } from "@/lib/server/game-words";
import { KIND_LINES } from "@/lib/game/start-gallery/menu.js";
import { etaWords } from "@/lib/season-fill";
import { wizardApi } from "../data";
import { jobKey, runJob, setJob, setLooking, useJobs } from "../couch/gallery-bold/ai-jobs";
import { baseOfGame, say, searchBases } from "../couch/gallery-bold/model";
import { Picks } from "../manage/board/controls";
import { useNow } from "../ui/bars";
import { Btn } from "../ui/parts";
import { StartFrame } from "./frame";
import { OneHead } from "./one";
import { settingOf, spanOf, type On, type Setting } from "./setting";
import { KindTile } from "./wall";

type Result = Extract<GameWordsResult["result"], { spec: unknown }>;
/** A moment they asked for that nobody looks for on this show yet, and which of the answer's it is. */
export interface Untold {
  ask: string;
  index: number;
  label: string;
  words: string;
}
/** What it usually takes, for the wait to count down from. */
const EXPECT_MS = 40_000;
const curly = (t: string) => t.replace(/'/g, "’");

export function askFor(on: On, words: string) {
  const { seasonId, couch } = on.input;
  runJob({ seasonId, couchId: couch.id, words }, (ask) => wizardApi.words(seasonId, couch.id, words, ask));
}

export function Words({ open, onBack, on, words: typed, onWords, bases, onGame, onKind, over }: { open: boolean; onBack: () => void; on: On; words: string; onWords: (w: string) => void; /** What plays here, for the nearest to their words. */ bases: Base[]; /** It's a game: `untold`, what they asked for that nobody looks for yet. `one`: the only one it could be, so its page takes this one's place. */ onGame: (x: Setting, untold: Untold | null, one: boolean) => void; onKind: (b: Base) => void; over?: React.ReactNode }) {
  const { input } = on;
  const key = jobKey(input.seasonId);
  const job = useJobs()[key] ?? null;
  const now = useNow(job?.state === "wait");
  useEffect(() => {
    if (!open) return;
    setLooking(input.seasonId);
    return () => setLooking(null);
  }, [open, input.seasonId]);
  const err = job?.state === "error" ? (job.error ?? { status: 0, message: "" }) : null;
  const r = job?.state === "done" ? (job.result?.result ?? null) : null;
  const res = r && r.state !== "unreadable" && r.state !== "none" ? (r as Result) : null;
  const askId = job?.result?.id ?? "";
  const said = (t: string) => curly(say(t, input.nouns, true));
  const make = (o: { spec: unknown; base?: string; name: string; bots?: { n: number; level: "easy" | "normal" | "sharp" } | null }): Setting | null => {
    const spec = o.spec as Spec;
    const of = on.sport?.bases ?? on.gm.BASES;
    const base = of.find((b) => b.id === o.base) ?? baseOfGame(spec, of, on.gm);
    const x = base && settingOf(on, base, { spec, span: spec.span ? spanOf(spec) : undefined, from: "describe", name: o.name, bots: o.bots ?? null });
    return x ? { ...x, said: job?.words ?? null, cant: res?.cantYet ?? [] } : null;
  };

  // Sure of it, and it plays: its own page, at once, in this one's place.
  const sure = res && res.state !== "choice" && !res.meant && res.spec && res.describe && !res.problems.length ? res : null;
  const landed = useRef<string | null>(null);
  useEffect(() => {
    if (!open || !sure || landed.current === askId) return;
    landed.current = askId;
    const x = make({ spec: sure.spec, name: sure.name ?? sure.describe!.short.title, bots: sure.offers.bots ?? null });
    if (!x) return;
    const m = sure.ask.find((a) => a.part === "newMoment" && a.moment)?.moment;
    setJob(key, null);
    // (What somebody can start looking for is said once, with the way to.)
    onGame(m ? { ...x, cant: x.cant?.filter((c) => !(c as { newMoment?: unknown }).newMoment) } : x, m ? { ask: askId, index: Math.max(0, sure.offers.moments?.findIndex((y) => y.label === m.label) ?? 0), label: m.label, words: job!.words } : null, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each answer
  }, [open, sure, askId]);

  const tiles = (res?.choices ?? []).filter((o) => o.state === "plays" && o.spec);
  const near = !tiles.length && (err || r) && !sure ? searchBases(job?.words ?? typed, bases).slice(0, 4).map((x) => x.base) : [];
  const tile = (id: string, name: string, line: string): WallKind => ({ id, group: "", name: said(name), line: said(line), often: "", need: null, bots: 0, n: null });
  const title = !job || job.state === "wait" ? "Making it" : res?.meant ? `${said(res.meant.name)} isn’t ready yet` : tiles.length ? "Which one?" : err?.status === 429 ? "That’s today’s" : err && (err.status === 502 || err.status === 503) ? "Try again soon" : "Say it another way";
  const line = !job || job.state === "wait" ? null : res?.meant ? "These are the nearest that play now" : tiles.length ? null : err?.status === 429 ? "You can say more tomorrow. These are near it." : err && (err.status === 502 || err.status === 503) ? "Our AI’s away, and that one didn’t count." : r ? "What does everybody do, and how do you win?" : curly(err?.message || "That one didn’t work.");
  const asks = res && !sure && !tiles.length ? res.ask.filter((a) => a.part !== "newMoment" && a.options.length > 1).slice(0, 2) : [];
  const again = () => typed.trim() && askFor(on, typed.trim());
  return (
    <StartFrame
      open={open}
      onClose={onBack}
      data="words"
      over={over}
      foot={
        job?.state === "wait" || err?.status === 429 ? undefined : (
          <form className="flex gap-1.5" onSubmit={(e) => (e.preventDefault(), again())}>
            <input data-words value={typed} onChange={(e) => onWords(e.target.value)} maxLength={2000} placeholder="Say the game you want" aria-label="Your game, in your words" enterKeyHint="go" className="h-[52px] min-w-0 flex-1 rounded-[4px] bg-secondary px-3.5 text-body font-semibold outline-none placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground" />
            <button type="submit" data-words-go aria-label="Make it" disabled={!typed.trim()} className="nd-press grid size-[52px] flex-none place-items-center rounded-[4px] bg-chyron text-chyron-foreground disabled:bg-secondary disabled:text-muted-foreground"><ArrowRight className="size-6" strokeWidth={2.5} aria-hidden /></button>
          </form>
        )
      }
    >
      <OneHead kind="own" name={title} line={line} onBack={onBack} />
      <div data-words-page={job?.state ?? "none"} className="px-4 pb-6">
        {(!job || job.state === "wait") && (
          <div role="status" aria-live="polite" className="rounded-[4px] bg-card p-3.5">
            <p className="line-clamp-4 text-body font-semibold leading-snug">“{job?.words ?? typed}”</p>
            <div className="relative mt-3.5 h-1.5 overflow-hidden rounded-[2px] bg-background">
              <i className="roll-sweep absolute inset-y-0 left-0 w-1/3 rounded-[2px] bg-foreground/70" />
            </div>
            <p data-words-eta className="mt-2.5 text-body-small font-semibold text-muted-foreground">{etaWords(Math.max(0, now - (job?.started ?? now)), EXPECT_MS)}. Go if you like: we’ll tell you when it’s in.</p>
          </div>
        )}
        {asks.map((a) => (
          <section key={a.question} data-words-ask className="mb-4">
            <h2 className="type-head mb-2 text-balance">{curly(a.question)}</h2>
            <Picks name={a.question} cols={Math.min(2, a.options.length)} on={undefined} onPick={(v: string) => runJob({ seasonId: input.seasonId, couchId: input.couch.id, words: job!.words }, (ask) => wizardApi.change(input.seasonId, input.couch.id, { from: askId, words: `${a.question} ${v}` }, ask))} options={a.options.map((o) => ({ v: o, says: curly(o) }))} />
          </section>
        ))}
        {(tiles.length > 0 || near.length > 0) && (
          <div data-words-near={tiles.length ? "choice" : "near"} className="grid grid-cols-2 gap-1.5">
            {tiles.map((o) => <KindTile key={o.base} k={tile(o.base, o.name, KIND_LINES[o.base] ?? o.plain ?? "")} onPick={() => ((x) => x && onGame(x, null, false))(make({ spec: o.spec, base: o.base, name: o.name }))} />)}
            {near.map((b) => <KindTile key={b.id} k={tile(b.id, b.name, KIND_LINES[b.id] ?? b.plain)} onPick={() => onKind(b)} />)}
          </div>
        )}
      </div>
    </StartFrame>
  );
}

/** What they asked for that nobody looks for on this show yet: looked for from the next episode on, once it's tapped, and the game made again with it in. */
export function LookFor({ on, untold, onAdded }: { on: On; untold: Untold; onAdded: () => void }) {
  const [added, setAdded] = useState(false);
  return (
    <div data-look-for className="mb-2 flex items-center gap-3 rounded-[4px] bg-card px-3.5 py-3">
      <b className="min-w-0 flex-1 text-row font-bold leading-tight">Nobody looks for “{untold.label}” here yet</b>
      <Btn
        className="h-11 flex-none px-3.5"
        action={async () => {
          if (!added) await wizardApi.addMoment(on.input.seasonId, untold.ask, untold.index);
          setAdded(true);
          askFor(on, untold.words);
          onAdded();
        }}
      >
        Look for it
      </Btn>
    </div>
  );
}
