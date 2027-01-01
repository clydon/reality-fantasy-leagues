"use client";

import { useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { CalendarPlus, Check, Tv, UserPlus } from "lucide-react";
import { dayOnly, seenFrom } from "@/lib/game/day-only";
import { calm, comingTime, dayDiff, dayOf } from "../clock";
import { plansApi, useHome, usePlanOptions, useSetPlans, type PlanEpisode, type PlanHow, type PlanOptions, type WatchPlan } from "../data";
import { NoteLook } from "../hub/note-look";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { Segmented } from "../settings/controls";
import { Avatar, useNow } from "../ui/bars";
import { FitName } from "../ui/fit-line";
import { Btn, Chip } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { ShowArt } from "../ui/show-bar";
import { toast } from "../ui/toast";
import { someNamed } from "@/lib/game/people-named";
import { useOpenTogether } from "../show/watch-open";
import { sayTime } from "@/lib/game/due-words.js";
import { planAsk, planHow } from "@/lib/game/plan-words";
import { nightDue, START_EARLY_MS } from "@/lib/game/watch-along";
import { openCouchSheet } from "./couch-sheets";
import { useSay } from "../show/say";

// Planned nights (docs/PLAN-new-design.md step 11 part 3; docs/design-round/look-couch-spec.md), opened from anywhere signed in with openPlan:
//   new   Plan a watch along: which episode (your next by default), as it airs or at your own time (a day and a time; a streaming season or an
//         episode that's aired is always your own), who's asked, as faces (those who watch it, to begin with), the very message they'll get
//         (lib/game/plan-words.ts, the one wording the push and the bell use), and Send.
//   plan  One planned night: when, who's in, I'm in / Can't make it, for whoever planned it Call it off (Undo), and Open the
//         watch along: together, one clock for everyone in it (step 13 part 3, watch-along.tsx useOpenTogether).
// Also the plate a show's Tonight and a couch show's sheet carry for each plan (PlanPlates). The plans come
// with the home read (watch-plans.ts); a write puts the answer's list back in it.

export type PlanTarget = { kind: "new"; seasonId: string; couchId: string; episode?: number } | { kind: "plan"; planId: string };

type Store = { target: PlanTarget | null; n: number };
let store: Store = { target: null, n: 0 };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const SERVER: Store = { target: null, n: 0 };

/** Open Plan a watch along (for a season, on a couch), or one planned night. */
export function openPlan(target: PlanTarget) {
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
};

function usePlanTarget(): Store {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => store,
    () => SERVER
  );
}

/** The sheets' host, in the signed-in layout. */
export function PlanSheets() {
  const { target, n } = usePlanTarget();
  const onOpenChange = (o: boolean) => !o && close();
  return (
    <>
      <NewPlanSheet key={`new-${n}`} target={target?.kind === "new" ? target : null} onOpenChange={onOpenChange} />
      <PlanSheet key={`plan-${n}`} planId={target?.kind === "plan" ? target.planId : null} onOpenChange={onOpenChange} />
    </>
  );
}

// ---------- the words ----------

/** Who's in and who's asked, from where you sit: "Riley and Sam are in · Jordan's asked", "Riley asked you". */
export function whoLine(p: WatchPlan, me: string): string {
  const others = p.people.filter((x) => x.userId !== me);
  const ins = others.filter((x) => x.answer === "in").map((x) => x.name);
  const asked = others.filter((x) => x.answer === "invited").map((x) => x.name);
  const yours = p.you === "host" || p.you === "in";
  if (p.you === "invited") return `${p.host.name} asked you`;
  const parts = ins.length ? [`${someNamed(yours ? ["You", ...ins] : ins)} ${ins.length === 1 && !yours ? "is" : "are"} in`] : yours ? ["Just you so far"] : [];
  if (asked.length) parts.push(`${someNamed(asked)} asked`);
  return parts.join(" · ");
}

// ---------- on a show's Tonight and a couch show's sheet ----------

/** The row for each planned night here: whose idea, when, who's in, and I'm in for whoever hasn't said (the bell's own row). */
export function PlanPlates({ plans, me }: { plans: WatchPlan[]; me: string }) {
  const say = useSay();
  const setPlans = useSetPlans();
  const openTogether = useOpenTogether();
  const now = useNow(false);
  if (!plans.length) return null;
  const answer = async (p: WatchPlan) => {
    setPlans((await plansApi.answer(p.id, "in")).plans);
    toast(`You’re in · ${p.label} ${say.ep(p.episode)}, ${comingTime(Date.parse(p.startsAt))}`);
  };
  return (
    <div className="flex flex-col gap-2">
      {plans.map((p) => {
        const yours = p.you === "host" || p.you === "in";
        return (
          <div key={p.id} data-plan={p.id} data-plan-you={p.you ?? "none"} className="relative rounded-[4px] bg-plate px-3">
            <NoteLook
              mark={p.host.userId ? <Avatar id={p.host.userId} name={p.host.name} size={40} /> : <PlanMark />}
              title={
                <button type="button" data-plan-open onClick={() => openPlan({ kind: "plan", planId: p.id })} className="text-left after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-ring">
                  Watch along, {say.ep(p.episode)}, {comingTime(Date.parse(p.startsAt))}
                </button>
              }
              line={`${planHow(p.how === "live")} · ${whoLine(p, me)}`}
              end={
                yours && !nightDue(p, now) ? (
                  <span data-plan-yours className="flex items-center gap-1 whitespace-nowrap text-body-small font-bold text-good">
                    <Check className="size-4" strokeWidth={3} aria-hidden />
                    You&rsquo;re in
                  </span>
                ) : yours ? (
                  // The night's watch along, together: one clock for everyone in it (step 13 part 3).
                  <Btn small data-plan-together onClick={() => openTogether(p)} className={END}>
                    Open
                  </Btn>
                ) : p.you === "out" ? (
                  <span className="text-body-small font-semibold text-muted-foreground">Can&rsquo;t make it</span>
                ) : (
                  <Btn small data-plan-in action={() => answer(p)} className={END}>
                    I&rsquo;m in
                  </Btn>
                )
              }
            />
          </div>
        );
      })}
    </div>
  );
}
const END = "relative z-[1]";
const PlanMark = () => (
  <span className="grid size-10 place-items-center rounded-[3px] bg-secondary">
    <Tv className="size-5" aria-hidden />
  </span>
);

// ---------- Plan a watch along ----------

const TIMES: [number, number][] = [
  [20, 0],
  [20, 30],
  [21, 0],
  [21, 30],
  [22, 0],
];
const DAYS_OFFERED = 4;
/** A shared start can be planned this far ahead (the server's two months, less a day for time zones). */
const LATEST_DAYS = 59;
/** A row of chips that scrolls sideways rather than wrapping (the sheet stays short enough to reach Send). */
const ROW = "-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none]";
const timeLabel = ([h, m]: [number, number]) => `${h % 12 || 12}:${String(m).padStart(2, "0")} PM`;
/** Any time of day: "2:30 PM", "11:00 AM". */
const clockWords = ([h, m]: [number, number]) => `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;

/** The days a shared start can be on: from the day the episode's out (or today), four in a row, at local midnight. */
function startDays(out: number, now: number): number[] {
  const first = new Date(Math.max(out, now));
  first.setHours(0, 0, 0, 0);
  return Array.from({ length: DAYS_OFFERED }, (_, i) => {
    const d = new Date(first);
    d.setDate(d.getDate() + i);
    return d.getTime();
  });
}

const momentOf = (day: number, [h, m]: [number, number]) => {
  const d = new Date(day);
  d.setHours(h, m, 0, 0);
  return d.getTime();
};

/** A local midnight as an <input type="date"> says it ("2026-11-05"), and back. */
const dateInput = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const fromDateInput = (v: string): number | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime() : null;
};
/** "21:30" (an <input type="time">) as [21, 30]. */
const fromTimeInput = (v: string): [number, number] | null => {
  const m = /^(\d{2}):(\d{2})/.exec(v);
  return m && Number(m[1]) < 24 && Number(m[2]) < 60 ? [Number(m[1]), Number(m[2])] : null;
};

/** "Nov 5". */
const dateOf = (t: number) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** A day, calmly: "Tonight", "Tomorrow", "Wed" this week, "Wed Nov 11" past it. */
const dayWord = (day: number, now: number) => {
  const d = dayDiff(day, now);
  return d === 0 ? "Tonight" : d === 1 ? "Tomorrow" : d < 7 ? dayOf(day) : `${dayOf(day)} ${dateOf(day)}`;
};

/** When an episode's out, under its number: "Thu", "Nov 5", "aired" (a streaming season's: "out"), "planned". */
const episodeWhen = (e: PlanEpisode, now: number, streaming = false) => {
  if (e.planned) return "planned";
  if (e.aired) return streaming ? "out" : "aired";
  const at = Date.parse(e.airAt!);
  const d = dayDiff(at, now);
  return d === 0 ? (dayOnly(at) ? "today" : "tonight") : d === 1 ? "tomorrow" : d < 7 ? dayOf(at) : dateOf(at);
};

function NewPlanSheet({ target, onOpenChange }: { target: { seasonId: string; couchId: string; episode?: number } | null; onOpenChange: (o: boolean) => void }) {
  const [asked] = useState(target);
  const t = target ?? asked;
  const opts = usePlanOptions(t?.seasonId ?? null, t?.couchId ?? null, !!target);
  const o = opts.data;
  return (
    <Sheet open={!!target} onOpenChange={onOpenChange} title="Plan a watch along" subtitle={o?.label}>
      <div data-plan-sheet={o ? (o.blocked ? "blocked" : "ready") : "loading"} className="flex flex-col pb-2">
        {opts.error ? (
          <p className="text-row text-muted-foreground">{(opts.error as Error).message}</p>
        ) : !o || !t ? (
          <div aria-busy className="h-64 animate-pulse rounded-[4px] bg-secondary" />
        ) : o.blocked ? (
          <div className="flex flex-col items-center gap-2 py-6 text-center">
            <Tv className="size-7 text-muted-foreground" aria-hidden />
            <b className="type-head">{o.people.length ? o.blocked.split(": ")[0] : "Nobody to watch with yet"}</b>
            <p data-plan-blocked className="type-small max-w-[32ch] text-muted-foreground">
              {o.people.length ? (/no episode has a time/.test(o.blocked) ? "Once an episode has a time you can ask them." : "The next season is the next one to plan.") : "Get somebody on the couch, and ask them here."}
            </p>
            {!o.people.length && (
              <Btn
                tone="must"
                wide
                className="mt-3"
                onClick={() => {
                  close();
                  openCouchSheet({ kind: "invite", couchId: o.couchId, show: o.label });
                }}
              >
                <UserPlus className="size-5" aria-hidden />
                Invite somebody
              </Btn>
            )}
          </div>
        ) : (
          <PlanForm o={o} episode={t.episode ?? null} />
        )}
      </div>
    </Sheet>
  );
}

function PlanForm({ o, episode: asked }: { o: PlanOptions; episode: number | null }) {
  const say = useSay();
  const setPlans = useSetPlans();
  const home = useHome().data;
  const me = home?.user.id ?? "";
  const [now] = useState(() => Date.now());
  const [episode, setEpisode] = useState(asked && o.episodes.some((e) => e.number === asked) ? asked : o.from!);
  const e = o.episodes.find((x) => x.number === episode) ?? o.episodes[0];
  const [pickedHow, setHow] = useState<PlanHow | null>(null);
  const how: PlanHow = e.live ? (pickedHow ?? "live") : "start";
  // (Nobody having said its hour, any time that day will do: whoever's asking may know it.)
  const out = seenFrom(Date.parse(e.airAt!));
  const days = startDays(out, now);
  // Valid starts: still to come, and once it's out.
  const ok = (day: number, tm: [number, number]) => momentOf(day, tm) > Math.max(now, out - 1);
  const firstDay = days.findIndex((d) => TIMES.some((tm) => ok(d, tm)));
  const [pickedDay, setDay] = useState<number | null>(null);
  const [pickedTime, setTime] = useState<number | null>(null);
  // Any day and time of your own (step 13 part 3): a weekend afternoon, next week.
  const [ownDay, setOwnDay] = useState<number | null>(null);
  const [ownTime, setOwnTime] = useState<[number, number] | null>(null);
  const [askDay, setAskDay] = useState(false);
  const [askTime, setAskTime] = useState(false);
  const di = pickedDay ?? Math.max(0, firstDay);
  const day = ownDay ?? days[di];
  const ti = pickedTime != null && ok(day, TIMES[pickedTime]) ? pickedTime : ok(day, TIMES[2]) ? 2 : TIMES.findIndex((tm) => ok(day, tm));
  const time: [number, number] | null = ownTime ?? (ti >= 0 ? TIMES[ti] : null);
  const latest = now + LATEST_DAYS * 86_400_000;
  const at = how === "live" ? out : time && ok(day, time) && momentOf(day, time) <= latest ? momentOf(day, time) : null;
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const invited = picked ?? new Set(o.people.filter((p) => p.watches).map((p) => p.userId));
  const existing = e.planned ? (home?.plans ?? []).find((p) => p.id === e.planned) ?? o.plans.find((p) => p.id === e.planned) : null;
  const going = o.people.filter((p) => invited.has(p.userId));

  const send = async () => {
    if (at == null || !invited.size) return;
    const r = await plansApi.plan(o.seasonId, o.couchId, { episode: e.number, how, startsAt: how === "start" ? new Date(at).toISOString() : undefined, invite: [...invited] });
    setPlans(r.plans);
    toast(`Invites sent · ${o.label} ${say.ep(e.number)}, ${comingTime(Date.parse(r.plan.startsAt))}`);
    close();
  };

  const chosenDay = `${dayWord(day, now)}${time ? `, ${clockWords(time)}` : ""}`;
  const ask = at == null ? null : planAsk({ host: home?.user.name ?? "You", show: o.label, ep: `${say.Ep(e.number)}`, live: how === "live", when: sayTime(at, now) });
  return (
    <>
      {o.episodes.length > 1 && (
        // One row, sideways: your next first.
        <div className={ROW} data-plan-episodes role="group" aria-label="Which episode">
          {o.episodes.map((x) => (
            <Chip key={x.number} on={x.number === e.number} data-plan-episode={x.number} onClick={() => setEpisode(x.number)} className="h-[52px] flex-none flex-col justify-center whitespace-nowrap !px-3.5">
              <span className="text-body-small font-bold leading-tight">{say.Ep(x.number, "short")}</span>
              <small className="text-[12px] font-medium leading-tight text-muted-foreground">{episodeWhen(x, now, o.release === "binge")}</small>
            </Chip>
          ))}
        </div>
      )}
      {existing ? (
        <div className="mt-4 flex flex-col gap-2.5" data-plan-existing={existing.id}>
          <p className="type-body text-muted-foreground">
            {existing.you === "host" || existing.you === "in" ? `You’re in for ${say.ep(e.number)} already.` : `${existing.host.name} got there first.`}
          </p>
          <PlanPlates plans={[existing]} me={me} />
        </div>
      ) : (
        <>
          <div className="mt-3" data-plan-how={how}>
            {e.live ? (
              <Segmented<PlanHow>
                label="When"
                options={[
                  { id: "live", title: "As it airs", sub: comingTime(out, now) },
                  { id: "start", title: "Another time", sub: how === "start" ? chosenDay : "You pick" },
                ]}
                value={how}
                attrs={(id) => ({ "data-how": id, "aria-pressed": String(how === id) })}
                onPick={setHow}
              />
            ) : (
              <p className="type-row" data-how="start">
                {o.release === "binge" && !e.aired ? `It’s out ${comingTime(out, now)}. When do you all start?` : "When do you all start?"}
              </p>
            )}
          </div>
          {how === "start" && (
            <div className="nd-unfold">
              <div className={`${ROW} mt-2.5`} data-plan-days role="group" aria-label="Which day">
                {days.map((d, i) => (
                  <Chip
                    key={d}
                    on={i === di && ownDay == null}
                    disabled={!TIMES.some((tm) => ok(d, tm))}
                    data-plan-day={i}
                    onClick={() => {
                      setDay(i);
                      setOwnDay(null);
                      setAskDay(false);
                    }}
                    className="h-11 flex-none whitespace-nowrap disabled:opacity-40"
                  >
                    {dayWord(d, now)}
                  </Chip>
                ))}
                <Chip on={ownDay != null || askDay} data-plan-day="own" onClick={() => setAskDay(true)} className="h-11 flex-none whitespace-nowrap">
                  {ownDay != null ? dayWord(ownDay, now) : "Another day"}
                </Chip>
              </div>
              {askDay && (
                <input
                  type="date"
                  data-plan-date
                  aria-label="Another day"
                  min={dateInput(Math.max(out, now))}
                  max={dateInput(latest)}
                  value={ownDay != null ? dateInput(ownDay) : ""}
                  onChange={(ev) => {
                    // One of the days offered is that chip, not a second of it.
                    const d = fromDateInput(ev.target.value);
                    const i = d == null ? -1 : days.indexOf(d);
                    if (i >= 0) setDay(i);
                    setOwnDay(i >= 0 ? null : d);
                  }}
                  className="mt-2 h-11 w-full rounded-[3px] border border-input bg-background px-3 text-base outline-0 focus:border-chyron-line"
                />
              )}
              <div className={`${ROW} mt-2`} data-plan-times role="group" aria-label="What time">
                {TIMES.map((tm, i) => (
                  <Chip
                    key={i}
                    on={i === ti && ownTime == null}
                    disabled={!ok(day, tm)}
                    data-plan-time={timeLabel(tm)}
                    onClick={() => {
                      setTime(i);
                      setOwnTime(null);
                      setAskTime(false);
                    }}
                    className="h-11 flex-none whitespace-nowrap disabled:opacity-40"
                  >
                    {timeLabel(tm)}
                  </Chip>
                ))}
                <Chip on={ownTime != null || askTime} data-plan-time="own" onClick={() => setAskTime(true)} className="h-11 flex-none whitespace-nowrap">
                  {ownTime ? clockWords(ownTime) : "Another time"}
                </Chip>
              </div>
              {askTime && (
                <input
                  type="time"
                  data-plan-clock
                  aria-label="Another time"
                  step={300}
                  value={ownTime ? `${String(ownTime[0]).padStart(2, "0")}:${String(ownTime[1]).padStart(2, "0")}` : ""}
                  onChange={(ev) => {
                    const tm = fromTimeInput(ev.target.value);
                    const i = tm ? TIMES.findIndex(([h, m]) => h === tm[0] && m === tm[1]) : -1;
                    if (i >= 0) setTime(i);
                    setOwnTime(i >= 0 ? null : tm);
                  }}
                  className="mt-2 h-11 w-full rounded-[3px] border border-input bg-background px-3 text-base outline-0 focus:border-chyron-line"
                />
              )}
              {at == null && (
                <p data-plan-when-bad className="mt-2 text-detail text-muted-foreground">
                  {time && momentOf(day, time) > latest ? "Plan it within two months" : `Pick a time still to come${out > now ? `, once ${say.ep(e.number)} is out` : ""}`}
                </p>
              )}
            </div>
          )}

          <div className={`mt-4 grid gap-1.5 ${o.people.some((p) => p.name.length > 9) ? "grid-cols-4" : "grid-cols-5"}`} data-plan-people role="group" aria-label="Who to ask">
            {o.people.map((p) => {
              const on = invited.has(p.userId);
              return (
                <button
                  key={p.userId}
                  type="button"
                  aria-pressed={on}
                  aria-label={`${p.name}${p.watches ? "" : ", new to it"}: ${on ? "asked" : "not asked"}`}
                  data-plan-person={p.name}
                  onClick={() => {
                    const next = new Set(invited);
                    if (next.has(p.userId)) next.delete(p.userId);
                    else next.add(p.userId);
                    setPicked(next);
                  }}
                  className={`nd-press flex min-w-0 flex-col items-center rounded-[3px] px-1 pb-1.5 pt-2.5 transition-colors ${on ? "chosen" : "text-muted-foreground"}`}
                >
                  <span className={`transition-opacity ${on ? "" : "opacity-35"}`}>
                    <Avatar id={p.userId} name={p.name} size={44} />
                  </span>
                  <span className="mt-1 w-full text-center font-semibold leading-tight">
                    <FitName px={12}>{p.name}</FitName>
                  </span>
                  {!p.watches && <small className="text-badge font-normal leading-tight text-muted-foreground">new to it</small>}
                </button>
              );
            })}
          </div>

          {/* What lands on their phone and in their bell, as it will read: drawn as the bell draws it. */}
          {ask && (
            <div className="mt-4" data-plan-ask>
              <p className="type-small mb-1.5 text-muted-foreground">What they&rsquo;ll get</p>
              <div className="rounded-[4px] bg-background/55 px-3">
                <NoteLook
                  mark={<Avatar id={me} name={home?.user.name ?? "You"} size={40} />}
                  title={ask.title}
                  line={ask.body}
                />
              </div>
            </div>
          )}
          <div className="sticky -bottom-[22px] -mx-4 -mb-[22px] bg-card px-4 pb-[22px] pt-4">
            <Btn tone="must" wide data-plan-send disabled={!invited.size || at == null} action={send}>
              {!going.length ? "Pick somebody to ask" : going.length < 3 ? `Ask ${going.map((p) => p.name).join(" and ")}` : going.length === o.people.length ? `Ask all ${going.length}` : `Ask ${going.length} of them`}
            </Btn>
          </div>
        </>
      )}
    </>
  );
}

// ---------- one planned night ----------

const ANSWER_WORD = { in: "In", invited: "Asked", out: "Can\u2019t make it" } as const;

function PlanSheet({ planId, onOpenChange }: { planId: string | null; onOpenChange: (o: boolean) => void }) {
  const say = useSay();
  const home = useHome().data;
  const setPlans = useSetPlans();
  const openTogether = useOpenTogether();
  const pathname = usePathname();
  const [shownId] = useState(planId);
  const id = planId ?? shownId;
  const p = (home?.plans ?? []).find((x) => x.id === id) ?? null;
  const me = home?.user.id ?? "";

  const run = async (what: () => Promise<{ plans: WatchPlan[] }>, said: string, undo?: () => Promise<{ plans: WatchPlan[] }>) => {
    setPlans((await what()).plans);
    toast(said, undo ? { undo: () => void undo().then((r) => setPlans(r.plans)).catch((e) => toast.quiet((e as Error).message)) } : {});
  };

  const at = p ? Date.parse(p.startsAt) : 0;
  const now = useNow(false);
  const live = p?.how === "live";
  // Past six people the buttons stay at the sheet's foot (l7-p18-twelve-shape.md T15: twelve rows stood over the way in).
  const footed = !!p && p.people.length > 6;
  const acts = p && (
    <div className={`${footed ? "" : "mt-4 "}flex flex-col gap-2.5`}>
      {(p.you === "host" || p.you === "in") && !nightDue(p, now) ? (
        // Before it opens the button led to a start screen that couldn't start (the check): what's true instead.
        <p data-plan-waits className="flex items-center justify-center gap-1.5 py-2 text-row font-semibold">
          <Check className="size-[18px] text-good" strokeWidth={3} aria-hidden />
          You&rsquo;re in. It opens {comingTime(at - (live ? 0 : START_EARLY_MS), now)}
        </p>
      ) : p.you === "host" || p.you === "in" ? (
        <Btn
          tone="must"
          wide
          data-plan-watch
          onClick={() => {
            close();
            openTogether(p);
          }}
        >
          <Tv className="size-5" aria-hidden />
          Open the watch along
        </Btn>
      ) : (
        <Btn tone="must" wide data-plan-yes action={() => run(() => plansApi.answer(p.id, "in"), `You\u2019re in · ${p.label} ${say.ep(p.episode)}`)}>
          I&rsquo;m in
        </Btn>
      )}
      {!pathname.startsWith(`/show/${p.seasonId}/`) && (
        <NavLink href={paths.show(p.seasonId)} className="nd-press grid h-[52px] place-items-center rounded-[3px] text-row font-bold outline-1 -outline-offset-1 outline-input">
          Open {p.label}
        </NavLink>
      )}
      {p.you === "host" ? (
        <Btn
          wide
          data-plan-cancel
          className="text-live"
          action={async () => {
            await run(
              () => plansApi.cancel(p.id, true),
              `Watch along called off · ${p.label} ${say.ep(p.episode)}`,
              () => plansApi.cancel(p.id, false)
            );
            close();
          }}
        >
          Call it off
        </Btn>
      ) : p.you !== "out" ? (
        <Btn wide data-plan-no action={() => run(() => plansApi.answer(p.id, "out"), "Got it. They\u2019ll watch along without you")}>
          Can&rsquo;t make it
        </Btn>
      ) : null}
    </div>
  );
  return (
    <Sheet
      open={!!planId}
      onOpenChange={onOpenChange}
      title="Watch along"
      subtitle={p ? `${p.label} · ${say.Ep(p.episode)}` : undefined}
      cover={p ? <ShowArt seasonId={`plan-${p.seasonId}`} artUrl={p.artUrl} name={p.name} bare className="size-full" /> : undefined}
      foot={footed ? acts : undefined}
    >
      {!p ? (
        <p className="pb-4 text-row text-muted-foreground">This one was called off, or it&rsquo;s over.</p>
      ) : (
        <div data-plan-detail={p.id} data-plan-you={p.you ?? "none"} className="flex flex-col pb-2">
          <p className="type-caption italic text-headline-card leading-[.95]">{comingTime(at, now)}</p>
          <p className="type-sub mt-1.5 text-muted-foreground">
            {planHow(live)}, {calm(at, now)}
          </p>
          {p.people.length > 3 && (
            <p data-plan-count className="type-row pt-4">
              {p.people.filter((x) => x.answer === "in" || x.userId === p.host.userId).length} of {p.people.length} are in
            </p>
          )}
          <div data-plan-people-list className="mt-2">
            {p.people.map((x) => (
              <div key={x.userId} data-plan-row={x.name} data-answer={x.answer} className="flex min-h-[54px] items-center gap-3 border-t border-border py-1.5 first:border-t-0">
                <span className={`rounded-[3px] ${x.userId === me ? "outline-2 outline-offset-1 outline-foreground" : ""}`}>
                  <Avatar id={x.userId} name={x.name} size={36} />
                </span>
                <b className="type-row min-w-0 flex-1 truncate">{x.userId === me ? "You" : x.name}</b>
                <small className={`flex items-center gap-1 text-body-small font-semibold ${x.answer === "in" ? "text-good" : "text-muted-foreground"}`}>
                  {x.answer === "in" && <Check className="size-4" strokeWidth={3} aria-hidden />}
                  {x.userId === p.host.userId ? (x.userId === me ? "Your idea" : "Their idea") : ANSWER_WORD[x.answer]}
                </small>
              </div>
            ))}
          </div>
          {!footed && acts}
        </div>
      )}
    </Sheet>
  );
}

/** The ⋯ menu's icon for the row. */
export const PlanIcon = CalendarPlus;
