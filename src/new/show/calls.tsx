"use client";

import { Peek } from "@/new/face/peek";
import { called as first } from "@/lib/game/cast-name.js";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { Check, ChevronRight, CircleQuestionMark, X } from "lucide-react";
import { airTime } from "../clock";
import { callsApi, useAfterCalls, useEpisodeCalls, type CallOption, type CallQuestion, type EpisodeCalls, type Verdict } from "../data";
import { useMe } from "../session";
import { Avatar } from "../ui/bars";
import { FitName } from "../ui/fit-line";
import { Btn, Chip } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { RunBar, runClosed, runSaved } from "./moves-run-store";
import { toast } from "../ui/toast";
import { Face, IconBox } from "./parts";
import { useSay } from "./say";

// Call it (docs/PLAN-new-design.md step 12 part 2; the mock's watching.js callSheet, show.js predictSheet, rulebook.js's talk
// show and Formula 1 calls), opened from anywhere signed in with openCall: before an episode airs, two one-tap calls about it
// (Who goes home? as faces, where someone goes home every episode; a moment as Yes / No), "Private until it airs"; once it's
// aired and you've seen it, how each call went and the couch's calls beside yours, and on a talk show "What happened?", which
// the couch settles (two agreeing). The calls are the server's (calls.ts): a public pool's Who goes home? is the same call.
// Also the rows that open it: Tonight's Extras, the Games tab's This week, the episode page.

export type CallTarget = { seasonId: string; couchId: string | null; episode: number; label: string; solo: boolean };

type Store = { target: CallTarget | null; n: number };
let store: Store = { target: null, n: 0 };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const SERVER: Store = { target: null, n: 0 };

/** Open Call it for an episode: the next to air (to call it), or one you've seen (how the calls went). */
export function openCall(target: CallTarget) {
  store = { ...store, target: null };
  emit();
  setTimeout(() => {
    store = { target, n: store.n + 1 };
    emit();
  }, 30);
}

const close = () => {
  store = { ...store, target: null };
  emit();
  // A run's step closed (moves-run-store.tsx): saved, the next one; else the run ends.
  runClosed("calls");
};
/** Down without a save (a run's Skip). */
export const closeCalls = close;

/** The sheet's host, in the signed-in layout. */
export function CallSheets() {
  const { target, n } = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => store,
    () => SERVER
  );
  return <CallSheet key={n} target={target} onOpenChange={(o) => !o && close()} />;
}

// ---------- the words ----------

const optionLabel = (q: CallQuestion, key: string | undefined) => (key ? (q.options.find((o) => o.key === key)?.label ?? key) : null);

/** How many of an episode's calls you've made, of how many. */
export function callsMade(c: EpisodeCalls | undefined): { made: number; of: number } {
  const keys = (c?.questions ?? []).map((q) => q.key);
  return { made: keys.filter((k) => c?.mine[k]).length, of: keys.length };
}

/** "Thien An went home", "It happened", "The couch says no", or what it's waiting for. */
export function callLine(q: CallQuestion, v: Verdict | undefined): string {
  if (!v || v.state === "waiting") return q.key === "out" ? "Waiting for who went home" : q.by === "couch" ? "What happened? The couch says" : "Waiting for the full results";
  if (v.state === "off") return `${v.why}: no call counts`;
  if (q.key === "out") return `${v.right.map((k) => first(optionLabel(q, k) ?? "Someone")).join(" and ")} went home`;
  if (q.by === "couch") return v.right[0] === "yes" ? "The couch says it happened" : "The couch says it didn't";
  return v.right[0] === "yes" ? "It happened" : "It didn't happen";
}

export const callRight = (v: Verdict | undefined, answer: string | undefined) => (v?.state === "known" && answer ? v.right.includes(answer) : null);

// ---------- the sheet ----------

function CallSheet({ target, onOpenChange }: { target: CallTarget | null; onOpenChange: (open: boolean) => void }) {
  const say = useSay();
  const open = !!target;
  const c = useEpisodeCalls(target?.seasonId ?? null, target?.couchId ?? null, target?.episode ?? null, open);
  const status = (c.error as { status?: number } | null)?.status;
  const d = c.data;
  const subtitle = !target
    ? undefined
    : d?.status === "open"
      ? d.paced
        ? "Private until they've watched it · see who got it after"
        : "Private until it airs · see who got it after"
      : d?.verdicts
        ? `${target.label} · how the calls went`
        : target.label;
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={say.one ? "Call it" : `Call it · ${say.Ep(target?.episode)}`} subtitle={subtitle} bar={<RunBar sheet="calls" />}>
      {c.isPending && open ? (
        <div aria-busy className="h-[260px] animate-pulse rounded-[4px] bg-secondary" />
      ) : !d || !target ? (
        <p className="py-4 text-sm text-muted-foreground">{status === 409 || status === 403 ? ((c.error as Error)?.message ?? "Not open.") : "Couldn't load it. Try again in a moment."}</p>
      ) : d.status === "open" ? (
        <OpenCalls key={JSON.stringify(d.mine)} target={target} d={d} onDone={() => onOpenChange(false)} />
      ) : d.status === "behind" ? (
        <div data-call-sheet={d.episode} data-call-status="behind" className="pb-2">
          <p className="mt-2 type-body ">{say.Ep(d.episode)}&apos;s calls say who&apos;s still in, so they wait until you&apos;ve seen {say.ep(d.catchUp)}.</p>
          <Btn wide className="mt-4" onClick={() => onOpenChange(false)}>
            OK
          </Btn>
        </div>
      ) : d.verdicts ? (
        <HowItWent target={target} d={d} />
      ) : (
        <div data-call-sheet={d.episode} data-call-status="closed" className="pb-2">
          <p className="mt-2 type-body ">
            {Object.keys(d.mine).length
              ? `${say.Ep(d.episode)} has aired. Your calls are in: see how they did once you've seen it.`
              : `Calls for ${say.ep(d.episode)} closed when it started.`}
          </p>
          <Btn wide className="mt-4" onClick={() => onOpenChange(false)}>
            OK
          </Btn>
        </div>
      )}
    </Sheet>
  );
}

/** Before it airs: each question, a tap to call it, then Lock in my calls (changeable until it airs). */
function OpenCalls({ target, d, onDone }: { target: CallTarget; d: EpisodeCalls; onDone: () => void }) {
  const after = useAfterCalls();
  const [picked, setPicked] = useState<Record<string, string>>(() => ({ ...d.mine }));
  const [saving, setSaving] = useState(false);
  const changed = d.questions.filter((q) => (picked[q.key] ?? null) !== (d.mine[q.key] ?? null));
  // At your own pace it's aired already: calls stay yours to change until you've seen it.
  const until = d.paced ? "you've seen it" : d.airAt ? airTime(Date.parse(d.airAt)) : "it airs";
  const save = async () => {
    if (!changed.length) return onDone();
    setSaving(true);
    try {
      after(await callsApi.call(target.seasonId, target.couchId, d.episode, Object.fromEntries(changed.map((q) => [q.key, picked[q.key] ?? null]))), target.couchId);
      // In a run the run says "Saved" and what's next, and opens it.
      const ran = runSaved();
      onDone();
      if (!ran) toast(`Called it · change until ${until}`);
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setSaving(false);
    }
  };
  if (!d.questions.length) {
    return <p className="py-4 text-sm text-muted-foreground">Nothing to call on this one: the show&apos;s rulebook has nothing callable yet.</p>;
  }
  return (
    <div data-call-sheet={d.episode} data-call-status="open">
      {d.questions.map((q) => (
        <div key={q.key} data-call-q={q.key} className="mt-3 first:mt-1">
          <p className="type-caption text-row tracking-[0.04em] text-muted-foreground">{q.lead}</p>
          {q.what && <b className="mt-0.5 block text-[17px] leading-snug">{q.what}</b>}
          <div className="mt-2.5">
            {q.kind === "cast" ? (
              <FaceGrid seasonId={target?.seasonId ?? null} options={q.options} chosen={picked[q.key] ?? null} onTap={(k) => setPicked((x) => ({ ...x, [q.key]: x[q.key] === k ? "" : k }))} />
            ) : (
              <div className="flex gap-2">
                {q.options.map((o) => (
                  <Chip
                    key={o.key}
                    on={picked[q.key] === o.key}
                    data-call-option={o.key}
                    onClick={() => setPicked((x) => ({ ...x, [q.key]: x[q.key] === o.key ? "" : o.key }))}
                    className="h-11 px-5 text-row"
                  >
                    {o.label}
                  </Chip>
                ))}
              </div>
            )}
          </div>
        </div>
      ))}
      <p data-call-count className="mt-4 text-detail text-muted-foreground">
        {d.scope === "couch"
          ? d.called
            ? `${d.called} on the couch ${d.called === 1 ? "has" : "have"} called it · nobody sees a call until ${d.paced ? "they've watched it" : "it airs"}`
            : `Nobody on the couch has called it yet · nobody sees a call until ${d.paced ? "they've watched it" : "it airs"}`
          : "Just for you: see how you did once you've watched it"}
      </p>
      <Btn tone={changed.length ? "must" : "optional"} wide className="mt-3" disabled={saving} onClick={save} data-call-save>
        {changed.length ? (Object.keys(d.mine).length ? "Save my calls" : "Lock in my calls") : "Done"}
      </Btn>
    </div>
  );
}

/** Who goes home?'s faces: a tap calls them (again: takes it back). */
function FaceGrid({ seasonId, options, chosen, onTap }: { seasonId: string | null; options: CallOption[]; chosen: string | null; onTap?: (key: string) => void }) {
  return (
    <div className="grid grid-cols-4 gap-2" role="group">
      {options.map((o) => {
        const on = chosen === o.key;
        return (
          <div key={o.key} className="relative min-w-0">
            <button
              type="button"
              aria-pressed={on}
              disabled={!onTap}
              data-call-option={o.key}
              data-call-name={o.label}
              onClick={() => onTap?.(o.key)}
              className={`w-full nd-press relative rounded-[3px] text-left disabled:opacity-100 ${on ? "outline-2 outline-offset-1 outline-foreground" : ""}`}
            >
              <Face src={o.photo} name={o.label} className="aspect-square w-full rounded-[3px] text-[24px]" />
              {on && (
                <span className="absolute left-1 top-1 grid size-5 place-items-center rounded-full bg-foreground text-background">
                  <Check className="size-3" strokeWidth={3} aria-hidden />
                </span>
              )}
              <b className="type-caption mt-1 block text-body-small">
                <FitName px={14}>{first(o.label)}</FitName>
              </b>
            </button>
            <Peek seasonId={seasonId} who={{ name: o.label, photo: o.photo }} called={first(o.label)} choose={onTap && { label: on ? "Your call" : `Call ${first(o.label)}`, off: on, onChoose: () => onTap(o.key) }} />
          </div>
        );
      })}
    </div>
  );
}

/** After it's aired and you've seen it: each call, what happened, yours and the couch's; a talk show's "What happened?". */
function HowItWent({ target, d }: { target: CallTarget; d: EpisodeCalls }) {
  const me = useMe();
  const after = useAfterCalls();
  const [saying, setSaying] = useState(false);
  const known = d.questions.filter((q) => d.verdicts?.[q.key]?.state === "known");
  const mineRight = known.filter((q) => callRight(d.verdicts?.[q.key], d.mine[q.key])).length;
  const madeAny = Object.keys(d.mine).length > 0;
  const say = async (key: string, said: "yes" | "no") => {
    setSaying(true);
    try {
      after(await callsApi.say(target.seasonId, target.couchId, d.episode, { [key]: d.says?.[key]?.mine === said ? null : said }), target.couchId);
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setSaying(false);
    }
  };
  const others = d.people.filter((p) => p.userId !== me.id);
  return (
    <div data-call-sheet={d.episode} data-call-status="closed" data-call-results>
      {madeAny && known.length > 0 && (
        <div data-call-score className="nd-beat mt-1 rounded-[4px] bg-plate p-4 text-plate-foreground">
          <span className="type-caption inline-block bg-chyron py-1 pl-2 pr-4 text-xs tracking-[0.06em] text-chyron-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_8px)_100%,0_100%)]">
            Your calls
          </span>
          <div className="mt-2 flex items-end gap-2.5">
            <b className="type-num text-[56px] leading-[.85]">
              {mineRight}/{known.length}
            </b>
            <span className="pb-1 text-detail text-plate-muted">{mineRight === known.length ? "You called it" : mineRight ? "Not bad" : "Not this time"}</span>
          </div>
        </div>
      )}
      {d.questions.map((q) => {
        const v = d.verdicts?.[q.key];
        const mine = d.mine[q.key];
        const ok = callRight(v, mine);
        const told = d.says?.[q.key];
        return (
          <div key={q.key} data-call-result={q.key} data-call-state={v?.state ?? "waiting"} className="mt-4 border-t border-border pt-3 first:border-t-0">
            <p className="type-caption text-row tracking-[0.04em] text-muted-foreground">{q.lead}</p>
            {q.what && <b className="mt-0.5 block text-[17px] leading-snug">{q.what}</b>}
            {q.key === "out" && v?.state === "known" ? (
              <div className="mt-2.5 flex gap-2" data-call-gone>
                {q.options
                  .filter((o) => v.right.includes(o.key))
                  .map((o) => (
                    <Face key={o.key} src={o.photo} name={o.label} out className="size-[76px] rounded-[3px] text-[24px]" />
                  ))}
              </div>
            ) : null}
            <p data-call-answer className="mt-2 text-row font-semibold">
              {callLine(q, v)}
            </p>
            {q.by === "couch" && v?.state !== "known" && (
              <div className="mt-2" data-call-say-row>
                <div className="flex gap-2">
                  {(["yes", "no"] as const).map((k) => (
                    <Chip key={k} on={told?.mine === k} disabled={saying} data-call-say={k} onClick={() => void say(q.key, k)} className="h-11 px-5 text-row">
                      {k === "yes" ? "It happened" : "It didn't"}
                    </Chip>
                  ))}
                </div>
                <small className="mt-1.5 block text-detail text-muted-foreground">
                  {d.alone
                    ? "Nobody else on the couch watches it: your say settles it"
                    : told && (told.yes || told.no)
                      ? `${told.yes} said it happened · ${told.no} said it didn't · two agreeing settle it`
                      : "Two on the couch agreeing settle it"}
                </small>
              </div>
            )}
            <p data-call-mine={ok === null ? "none" : ok ? "right" : "wrong"} className="mt-1.5 flex items-center gap-1.5 text-sm text-muted-foreground">
              {ok === true ? <Check className="size-4 text-good" strokeWidth={3} aria-hidden /> : ok === false ? <X className="size-4 text-live" strokeWidth={3} aria-hidden /> : null}
              {mine ? `You called ${q.key === "out" ? first(optionLabel(q, mine) ?? "") : (optionLabel(q, mine) ?? "").toLowerCase()}` : "No call from you"}
            </p>
            {others.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-2" data-call-people>
                {others
                  .filter((p) => p.calls[q.key])
                  .map((p) => {
                    const theirs = callRight(v, p.calls[q.key]);
                    return (
                      <span key={p.userId} className="flex items-center gap-1.5 text-sm" data-call-person={p.name}>
                        <Avatar id={p.userId} name={p.name} size={24} />
                        <span className="text-muted-foreground">{p.name}</span>
                        <b className="font-semibold">{q.key === "out" ? first(optionLabel(q, p.calls[q.key]) ?? "") : optionLabel(q, p.calls[q.key])}</b>
                        {theirs === true ? <Check className="size-3.5 text-good" strokeWidth={3} aria-label="right" /> : theirs === false ? <X className="size-3.5 text-live" strokeWidth={3} aria-label="wrong" /> : null}
                      </span>
                    );
                  })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------- a game scored by the calls: its own tab (lane 5, part 5) ----------

/** A call's own words in a row: the moment ("Learned of an idol or advantage privately") or the question ("Who goes home?"). */
export const callAsk = (q: CallQuestion) => q.what ?? q.lead;
/** A call's answer in words: the castaway's first name, or Yes / No. */
export const callAnswer = (q: CallQuestion, key: string | undefined) => (q.kind === "cast" ? first(optionLabel(q, key) ?? "") : (optionLabel(q, key) ?? ""));

/**
 * My calls (lane 5, C18): the head ("Ep 6 · make 2 calls", the due dot while one is blank, the page's one yellow, no button: a tap
 * saves), a pip a call and when they lock, then a row a call: Who goes home? opens its faces (a tap saves and closes), a moment is
 * answered in its row (Yes or No, yours the `chosen` lift). Every save says what it saved, with Undo. `last` follows the rows (C6).
 */
export function CallRows({ target, last }: { target: CallTarget; last?: ReactNode }) {
  const say = useSay();
  const c = useEpisodeCalls(target.seasonId, target.couchId, target.episode);
  const after = useAfterCalls();
  const [over, setOver] = useState<Record<string, string | null>>({});
  const [picking, setPicking] = useState<string | null>(null);
  const d = c.data;
  if (c.isPending)
    return (
      <div aria-busy className="grid gap-1.5">
        <div className="h-6 w-2/3 rounded-[2px] bg-secondary" />
        {[0, 1].map((i) => (
          <div key={i} className="h-14 rounded-[2px] bg-secondary/60" />
        ))}
      </div>
    );
  if (!d) return <p className="type-row text-muted-foreground">Couldn&apos;t load your calls · Try again</p>;
  const ep = `${say.Ep(d.episode, "short")}`;
  const valueOf = (q: CallQuestion) => (q.key in over ? over[q.key] : (d.mine[q.key] ?? null));
  const made = d.questions.filter((q) => valueOf(q)).length;
  const open = d.status === "open";
  const until = d.paced ? "until you've seen it" : d.airAt ? airTime(Date.parse(d.airAt)) : "";
  const save = async (q: CallQuestion, v: string | null, undo = true) => {
    const prev = valueOf(q);
    setOver((x) => ({ ...x, [q.key]: v }));
    try {
      after(await callsApi.call(target.seasonId, target.couchId, d.episode, { [q.key]: v }), target.couchId);
      setOver((x) => {
        const y = { ...x };
        delete y[q.key];
        return y;
      });
      if (!undo) return toast("Undone");
      toast(v ? `${callAnswer(q, v)} · your call for ${ep}` : `Call taken back · ${callAsk(q)}`, { undo: () => void save(q, prev, false) });
    } catch (e) {
      setOver((x) => ({ ...x, [q.key]: prev }));
      const why = (e as Error).message || "";
      toast.quiet(/locked|started|closed|aired/i.test(why) ? why : "Not saved · Try again");
    }
  };
  const picked = picking ? (d.questions.find((q) => q.key === picking) ?? null) : null;
  return (
    <div data-call-rows={d.episode} data-call-status={d.status}>
      <b className="type-head block">
        {open && made < d.questions.length && <i aria-hidden data-head-due className="mr-2 inline-block size-2 rounded-full bg-chyron-line align-[0.12em]" />}
        {d.status === "behind" ? `${ep} · see ${say.ep(d.catchUp, "short")} first` : open ? `${ep} · make ${d.questions.length === 1 ? "1 call" : `${d.questions.length} calls`}` : `${ep} · your calls`}
      </b>
      {open && d.questions.length > 0 && (
        <p data-call-pips={`${made}/${d.questions.length}`} className="mt-1.5 flex items-center gap-2">
          <span aria-hidden className="flex gap-1">
            {d.questions.map((q) => (
              <i key={q.key} className={`size-2 rounded-full ${valueOf(q) ? "bg-foreground" : "shadow-[inset_0_0_0_1.5px_var(--edge)]"}`} />
            ))}
          </span>
          <span className="type-small text-muted-foreground">{made === d.questions.length ? `All ${made} made` : `${made} of ${d.questions.length} made`}</span>
          {until && <span className="type-small ml-auto whitespace-nowrap font-semibold text-muted-foreground">{d.paced ? `open ${until}` : `locks ${until}`}</span>}
        </p>
      )}
      {d.status === "closed" && <p className="type-small mt-1 text-muted-foreground">{Object.keys(d.mine).length ? "Locked · see how they did once you've seen it" : "Locked when it started · no calls from you"}</p>}
      {d.status !== "behind" && (
        <ul className="mt-2">
          {d.questions.map((q) => {
            const v = valueOf(q) ?? undefined;
            const face = q.kind === "cast" && v ? (q.options.find((o) => o.key === v) ?? null) : null;
            const ask = (
              <span className="min-w-0 flex-1">
                <b className="type-row block">{callAsk(q)}</b>
                <small className="type-small block text-muted-foreground">{q.what ? `${q.lead} · counts if you're right` : "Counts if you're right"}</small>
              </span>
            );
            if (q.kind !== "cast")
              return (
                <li key={q.key} data-call-row-q={q.key} className="flex min-h-14 items-center gap-3 border-t border-border py-2 first:border-t-0">
                  {ask}
                  <span role="group" aria-label={callAsk(q)} className="flex flex-none overflow-hidden rounded-[3px] bg-secondary">
                    {q.options.map((o) => (
                      <button
                        key={o.key}
                        type="button"
                        aria-pressed={v === o.key}
                        disabled={!open}
                        data-call-option={o.key}
                        onClick={() => void save(q, v === o.key ? null : o.key)}
                        className={`nd-press type-row h-11 min-w-14 px-3 disabled:opacity-100 ${v === o.key ? "chosen" : "text-muted-foreground"}`}
                      >
                        {o.label}
                      </button>
                    ))}
                  </span>
                </li>
              );
            return (
              <li key={q.key} data-call-row-q={q.key} className="border-t border-border first:border-t-0">
                <button type="button" disabled={!open} data-call-row-open={q.key} onClick={() => setPicking(q.key)} className="nd-press flex min-h-14 w-full items-center gap-3 py-2 text-left disabled:opacity-100">
                  {ask}
                  {face ? (
                    <span data-call-answer={face.key} className="grid flex-none justify-items-center gap-0.5">
                      <Face src={face.photo} name={face.label} className="size-10 rounded-[2px] text-body" />
                      <small className="max-w-14 text-center text-detail font-semibold">
                        <FitName px={13}>{first(face.label)}</FitName>
                      </small>
                    </span>
                  ) : open ? (
                    <span className="flex flex-none items-center gap-0.5 text-body font-semibold text-muted-foreground">
                      Call
                      <ChevronRight className="size-4" aria-hidden />
                    </span>
                  ) : (
                    <span className="type-small flex-none text-muted-foreground">No call</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {last}
      <Sheet open={!!picked} onOpenChange={(o) => !o && setPicking(null)} title={picked ? callAsk(picked) : ""} subtitle="Counts if you're right">
        {picked && (
          <div data-call-picker={picked.key}>
            <FaceGrid
              seasonId={target.seasonId}
              options={picked.options}
              chosen={valueOf(picked)}
              onTap={(k) => {
                const v = valueOf(picked) === k ? null : k;
                setPicking(null);
                void save(picked, v);
              }}
            />
          </div>
        )}
      </Sheet>
    </div>
  );
}

/** A call wearing its fate (lane 5, C6's marks for a call): your answer's face or word, the Win Green tick or the muted cross. */
export function MarkedCall({ q, answer, v, size = 32 }: { q: CallQuestion; answer: string | undefined; v: Verdict | undefined; size?: number }) {
  const ok = callRight(v, answer);
  const face = q.kind === "cast" && answer ? (q.options.find((o) => o.key === answer) ?? null) : null;
  const label = answer ? callAnswer(q, answer) : "No call";
  return (
    <span data-marked={ok === true ? "right" : ok === false ? "wrong" : v?.state === "off" ? "void" : "open"} aria-label={`${label}${ok === true ? ", right" : ok === false ? ", wrong" : ""}`} className="relative inline-grid flex-none justify-items-center">
      {face ? (
        <Face src={face.photo} name={face.label} className={`rounded-[2px] text-detail ${ok === false ? "opacity-55" : ""}`} style={{ width: size, height: size }} />
      ) : (
        <b className={`type-row grid place-items-center rounded-[2px] bg-secondary px-1.5 ${ok === false ? "text-muted-foreground" : ""}`} style={{ minWidth: size, height: size }}>
          {answer ? label : "–"}
        </b>
      )}
      {ok === true && (
        <i aria-hidden className="absolute -bottom-1 -right-1 grid size-4 place-items-center rounded-full bg-good text-good-foreground">
          <Check className="size-2.5" strokeWidth={4} />
        </i>
      )}
      {ok === false && (
        <i aria-hidden className="absolute -bottom-1 -right-1 grid size-4 place-items-center rounded-full bg-secondary text-muted-foreground">
          <X className="size-2.5" strokeWidth={4} />
        </i>
      )}
    </span>
  );
}

/** Your calls of an episode wearing their marks, for the Games tab's card (lane 7 part 16); nothing when you made none. */
export function CallsNight({ target }: { target: CallTarget }) {
  const d = useEpisodeCalls(target.seasonId, target.couchId, target.episode).data;
  if (!d) return <span aria-hidden className="block h-8" />;
  if (!d.questions.some((q) => d.mine[q.key])) return null;
  return (
    <span data-calls-night={d.episode} className="flex items-center gap-2.5">
      {d.questions.map((q) => (
        <MarkedCall key={q.key} q={q} answer={d.mine[q.key]} v={d.verdicts?.[q.key]} size={28} />
      ))}
    </span>
  );
}

/** How an episode's calls went, under My calls (lane 5, C18 with C6's row): "Ep 5: 1 of 2 right" (never "0 points"), your calls
 *  wearing their marks; a row that opens Calls at that episode. Nothing before you've seen it or when you made none. */
export function CallResultLine({ target, onOpen }: { target: CallTarget; onOpen: () => void }) {
  const say = useSay();
  const c = useEpisodeCalls(target.seasonId, target.couchId, target.episode);
  const d = c.data;
  if (!d || !d.verdicts || !Object.keys(d.mine).length) return null;
  const known = d.questions.filter((q) => d.verdicts?.[q.key]?.state === "known");
  const got = known.filter((q) => callRight(d.verdicts?.[q.key], d.mine[q.key])).length;
  return (
    <button type="button" data-call-result-line={d.episode} onClick={onOpen} className="nd-press mt-2 flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2.5 text-left">
      <span className="min-w-0 flex-1">
        <b className="type-row block">{known.length ? `${say.Ep(d.episode, "short")}: ${got} of ${known.length} right` : `${say.Ep(d.episode, "short")}: still settling`}</b>
        <span data-call-marks className="mt-2 flex flex-wrap items-start gap-2.5">
          {d.questions.map((q) => (
            <MarkedCall key={q.key} q={q} answer={d.mine[q.key]} v={d.verdicts?.[q.key]} />
          ))}
        </span>
      </span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/** Calls (lane 5, C19): an episode's calls from the calls store, each with what happened (one verdict line) and everyone's answer as
 *  faces, marked. Before it locks, who has called (a count, nobody's answer); behind your mark, held. */
export function CallsSaid({ target }: { target: CallTarget }) {
  const say = useSay();
  const c = useEpisodeCalls(target.seasonId, target.couchId, target.episode);
  const d = c.data;
  if (c.isPending) return <div aria-busy className="h-40 rounded-[2px] bg-secondary/60" />;
  if (!d) return <p className="type-row text-muted-foreground">Couldn&apos;t load the calls · Try again</p>;
  if (d.status === "open")
    return (
      <p data-calls-said="open" className="type-row text-muted-foreground">
        {d.called ? `${d.called} ${d.called === 1 ? "has" : "have"} called it · calls show once it starts` : "Nobody has called it yet · calls show once it starts"}
      </p>
    );
  if (!d.verdicts) return <p data-calls-said="held" className="type-row text-muted-foreground">{d.catchUp ? `See ${say.ep(d.catchUp, "short")} first` : "Calls show once you've seen it"}</p>;
  if (!d.people.length) return <p data-calls-said="none" className="type-row text-muted-foreground">Nobody called {say.ep(d.episode, "short")}</p>;
  return (
    <div data-calls-said={d.episode} className="grid gap-4">
      {d.questions.map((q) => {
        const v = d.verdicts?.[q.key];
        return (
          <div key={q.key} data-call-said={q.key} className="border-t border-border pt-3 first:border-t-0 first:pt-0">
            <b className="type-row block">{callAsk(q)}</b>
            <small className="type-small block text-muted-foreground">{callLine(q, v)}</small>
            <ul className="mt-2 grid grid-cols-4 gap-2">
              {d.people.map((p) => (
                <li key={p.userId} data-call-person={p.name} className="grid justify-items-center gap-1">
                  <MarkedCall q={q} answer={p.calls[q.key]} v={v} size={44} />
                  <span className="flex max-w-full items-center gap-1">
                    <Avatar id={p.userId} name={p.name} size={16} />
                    <small className="truncate text-detail font-semibold">{p.name}</small>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

// ---------- where it opens from ----------

/** A row that opens Call it for the next episode: Call it for Episode 7, or your calls are in (Tonight's Extras, This week, where
 *  its rows have icons). */
export function CallRow({ target, icon }: { target: CallTarget; icon?: boolean }) {
  const say = useSay();
  const c = useEpisodeCalls(target.seasonId, target.couchId, target.episode);
  const d = c.data;
  if (!d || (!d.questions.length && d.status !== "behind")) return null;
  const { made, of } = callsMade(d);
  const done = d.status === "open" && of > 0 && made === of;
  const title = d.status === "behind" ? `Call it for ${say.ep(d.episode)}` : done ? `Your calls for ${say.ep(d.episode)} are in` : `Call it for ${say.ep(d.episode)}`;
  const line =
    d.status === "behind"
      ? `See ${say.ep(d.catchUp)} first`
      : done
        ? `Change until ${d.paced ? "you've seen it" : d.airAt ? airTime(Date.parse(d.airAt)) : "it airs"}`
        : `${of === 1 ? "One quick call" : "Two quick calls"} · see who got it after`;
  const state = d.status === "behind" ? "" : done ? "Called" : made ? `${made} of ${of}` : "Call";
  return (
    <button
      type="button"
      data-call-row={d.episode}
      data-called={done ? "yes" : "no"}
      onClick={() => openCall(target)}
      className="nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2 text-left"
    >
      {icon && <IconBox icon={CircleQuestionMark} />}
      <span className="min-w-0 flex-1">
        <b className="block text-row font-semibold">{title}</b>
        <small className="mt-0.5 block text-detail text-muted-foreground">{line}</small>
      </span>
      {state && <span className="text-detail font-semibold text-muted-foreground">{state}</span>}
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/** How an episode's calls went, for one you've seen: a row that opens them (Tonight's Extras); nothing when nobody called it. */
export function CallResultRow({ target, need = "any" }: { target: CallTarget; need?: "mine" | "any" }) {
  const say = useSay();
  const c = useEpisodeCalls(target.seasonId, target.couchId, target.episode);
  const d = c.data;
  const mine = Object.keys(d?.mine ?? {}).length > 0;
  if (!d || !d.verdicts || (!mine && (need === "mine" || !d.people.length))) return null;
  const known = d.questions.filter((q) => d.verdicts?.[q.key]?.state === "known");
  const got = known.filter((q) => callRight(d.verdicts?.[q.key], d.mine[q.key])).length;
  const settling = known.length < d.questions.length;
  return (
    <button
      type="button"
      data-call-result-row={d.episode}
      onClick={() => openCall(target)}
      className="nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2 text-left"
    >
      <span className="min-w-0 flex-1">
        <b className="block text-row font-semibold">
          {mine ? (known.length ? `${say.Ep(d.episode)}: you called ${got} of ${known.length}` : `Your calls for ${say.ep(d.episode)}`) : `${say.Ep(d.episode)}: the couch's calls`}
        </b>
        <small className="mt-0.5 block text-detail text-muted-foreground">
          {settling ? (d.questions.some((q) => q.by === "couch") ? "What happened? Say, and see the couch's calls" : "Still settling · see the couch's calls") : "See the couch's calls"}
        </small>
      </span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/** An episode you've seen (the episode page): its calls under a heading; nothing when nobody called it. */
export function CallResults({ target }: { target: CallTarget }) {
  const c = useEpisodeCalls(target.seasonId, target.couchId, target.episode);
  const d = c.data;
  if (!d || !d.verdicts || (!Object.keys(d.mine).length && !d.people.length)) return null;
  return (
    <section className="mt-[26px]" data-episode-calls>
      <h2 className="type-caption mb-1 text-[24px]">Call it</h2>
      <CallResultRow target={target} />
    </section>
  );
}
