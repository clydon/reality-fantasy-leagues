"use client";
/* eslint-disable design-system/no-hand-typed-size -- a drawing: its sizes are what is being decided, and become steps when it is built */

// The answers (docs/design-round/scripted-games-shape.md, "Getting the answers"). Getting them is the app's regular way (new/show/get-results.tsx: one yellow button, one sheet, ChatGPT's link
// back), and nothing here says what it can or can't find. The page is one page from the episode's end on: what everybody said, then the side each came out on, in the same place. The two ways sit
// at its top for everything still open: ask ChatGPT (the first time, or again), or ask the couch, where everybody says yes, no or not sure. Tap into a question to ask about that one alone.
import type { ReactNode } from "react";
import { Check, ChevronRight, ExternalLink, RefreshCw, Users, X } from "lucide-react";
import { Btn } from "../../ui/parts";
import { Bar, Face, Foot, Must, PEOPLE, Phone, Poster, SHOWS, useShow, type Ask, type Pic, type Thought, type Who } from "./kit";

const ALL: Who[] = ["you", "rose", "mo"];
/** How far along: one bar a question. */
export const Steps = ({ at, n = 5 }: { at: number; n?: number }) => (
  <span className="flex gap-1" aria-label={`${at + 1} of ${n}`}>
    {Array.from({ length: n }, (_, i) => (
      <i key={i} className={`h-[4px] flex-1 rounded-full ${i <= at ? "bg-foreground" : "bg-foreground/25"}`} />
    ))}
  </span>
);
/** The picture behind one question, dark at the top and all the way down. */
const Behind = ({ p, h = 560 }: { p: Pic; h?: number }) => (
  <div className="absolute inset-0 -z-10">
    <Poster p={p} className="absolute inset-x-0 top-0" style={{ height: h }} zoom={1.16} />
    <span className="absolute inset-x-0 top-0" style={{ height: h + 2, background: "linear-gradient(180deg,rgba(8,10,16,.72) 0%,rgba(8,10,16,.1) 30%,rgba(8,10,16,.25) 52%,var(--background) 100%)" }} />
  </div>
);
const Tick = () => (
  <span className="absolute -bottom-1 -right-1 grid size-[13px] place-items-center rounded-full bg-good text-background">
    <Check className="size-[9px]" strokeWidth={4.5} aria-hidden />
  </span>
);

// ---------- one page: what everybody said, then how it came out ----------

/** Who said this side. It came out this way: lifted, and they're ticked. */
const Side = ({ v, a, out }: { v: boolean; a: Ask; out: boolean | null }) => {
  const [won, lost] = [out === v, out !== null && out !== v];
  return (
    <span className={`flex h-[34px] items-center gap-2 rounded-[3px] px-2.5 ${won ? "chosen" : "bg-white/[.05]"} ${lost ? "text-muted-foreground" : ""}`}>
      <b className={`text-row ${won ? "font-extrabold" : "font-semibold"}`}>{v ? "Yes" : "No"}</b>
      <span className="flex gap-1.5">
        {ALL.filter((w) => a.said[w] === v).map((w) => (
          <span key={w} className="relative">
            <Face who={w} size={23} dim={lost} />
            {won && <Tick />}
          </span>
        ))}
      </span>
    </span>
  );
};
const Way = ({ children, wide = false }: { children: ReactNode; wide?: boolean }) => <span className={`flex h-12 items-center justify-center gap-2 rounded-[3px] bg-white/[.1] text-row font-bold ${wide ? "w-full" : "flex-1"}`}>{children}</span>;
const Couch = ({ children, but }: { children: ReactNode; but?: Who }) => (
  <>
    {children}
    <span className="flex gap-1">
      {ALL.filter((w) => w !== "you" && w !== but).map((w) => (
        <Face key={w} who={w} size={20} />
      ))}
    </span>
  </>
);
type At = "none" | "in" | "open" | "asked";
const lineOf = (a: Ask, at: At): ReactNode => {
  const saw = ALL.filter((w) => a.saw?.[w] === a.is);
  if (at === "open") return "Still open";
  if (at === "asked") return "You said yes. Rose or Mo next";
  if (at === "in") return a.why || (saw.length === 3 ? "All three of you" : saw.map((w) => PEOPLE[w].name).join(" and "));
  return null;
};
/** One height whatever it's come to, so nothing moves as they land. Tap into it for that one alone. */
const Q = ({ a, at }: { a: Ask; at: At }) => {
  const line = lineOf(a, at);
  return (
    <div className="flex min-h-[94px] overflow-hidden rounded-[4px] bg-card">
      <Poster p={a.p} className="w-[64px] flex-none self-stretch" />
      <div className="flex min-w-0 flex-1 flex-col justify-center px-2.5 py-2">
        <span className="flex items-start gap-1">
          <b className="min-w-0 flex-1 text-[16px] font-semibold leading-tight [text-wrap:pretty]">{a.past}</b>
          <ChevronRight className="size-[18px] flex-none text-muted-foreground" aria-hidden />
        </span>
        {line && <span className={`mt-0.5 block type-small leading-snug ${at === "in" ? "text-muted-foreground" : "font-semibold"}`}>{line}</span>}
        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
          <Side v a={a} out={at === "in" ? a.is : null} />
          <Side v={false} a={a} out={at === "in" ? a.is : null} />
        </div>
      </div>
    </div>
  );
};
const Guess = ({ t, at }: { t: Thought; at: At }) => {
  const won = t.got === "yes" ? t.pays : t.got === "half" ? t.pays / 2 : 0;
  const SAY = { yes: "It happened", half: "Half of it", no: "It didn’t" } as const;
  return (
    <div className="overflow-hidden rounded-[4px] bg-card">
      <div className="flex">
        <Poster p={t.p} className="w-[64px] flex-none self-stretch" />
        <div className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5">
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <Face who={t.who} size={22} />
              <b className="text-row font-semibold">{PEOPLE[t.who].name}</b>
            </span>
            <b className="mt-1.5 block text-[16px] font-semibold leading-tight [text-wrap:pretty]">{t.says}</b>
            {at === "in" ? (
              <span className="mt-1 block type-small leading-snug text-muted-foreground">
                <b className={won ? "text-good" : ""}>{SAY[t.got]}.</b> {t.why}
              </span>
            ) : at === "open" ? (
              <span className="mt-1 block type-small font-semibold">Still open</span>
            ) : null}
          </span>
          <b className={`type-num text-[28px] ${at === "in" ? (won ? "text-good" : "text-muted-foreground") : ""}`}>{at === "in" ? (won ? `+${won}` : "0") : t.pays}</b>
        </div>
      </div>
    </div>
  );
};
export type Moment = "none" | "getting" | "open" | "asked" | "done";
export const Went = ({ at, whole = false }: { at: Moment; whole?: boolean }) => {
  const s = useShow();
  const there = at !== "none" && at !== "getting";
  // The ones it came back without: the small ones, for these three.
  const open = (a: Ask) => (at === "open" || at === "asked") && !!a.small && !a.why;
  const counted = s.asks.filter((a) => there && !open(a));
  return (
    <Phone h={760} art={{ p: "back", h: 220 }} className={whole ? "" : "max-h-[760px]"}>
      <Bar />
      <div className="px-4 pt-4">
        <p className="type-kicker text-[13px]">Episode {s.ep}</p>
        <h1 className="type-title mt-1.5 text-[46px]">Did we see it?</h1>
      </div>
      {/* The two ways, for everything still open: one height whatever's here. */}
      <div className="px-4 pt-3">
        <div className="h-[56px]">
          {at === "none" && <Must>Get the answers</Must>}
          {at === "getting" && (
            <span className="flex h-[56px] items-center gap-3 rounded-[3px] bg-card px-4 text-[17px] font-bold">
              <i className="size-2.5 rounded-full bg-foreground" aria-hidden />
              Getting the answers
              <span className="ml-auto block h-1 w-[92px] overflow-hidden rounded-[2px] bg-secondary">
                <i className="ml-5 block h-1 w-10 rounded-[2px] bg-foreground/80" />
              </span>
            </span>
          )}
          {there && (
            <span className="flex h-[56px] gap-1.5">
              {ALL.map((w) => (
                <span key={w} className="flex flex-1 items-center gap-2 rounded-[4px] bg-card px-2.5">
                  <Face who={w} size={32} />
                  <span className="leading-none">
                    <b className="type-num text-[26px]">{counted.filter((a) => a.said[w] === a.is).length}</b>
                    <span className="type-small text-muted-foreground"> of {counted.length}</span>
                  </span>
                </span>
              ))}
            </span>
          )}
        </div>
        <div className="mt-1.5 flex h-12 items-center gap-1.5">
          {!there ? (
            <Way wide>
              <Couch>Or ask the couch</Couch>
            </Way>
          ) : at === "done" ? (
            <span className="w-full text-center text-body-small text-muted-foreground">Tap one that’s wrong</span>
          ) : (
            <>
              <Way>Ask ChatGPT again</Way>
              <Way>
                <Couch>Ask the couch</Couch>
              </Way>
            </>
          )}
        </div>
      </div>
      <div className="mt-2 flex flex-col gap-1.5 px-4">
        {s.asks.map((a) => (
          <Q key={a.q} a={a} at={!there ? "none" : open(a) ? (at === "asked" ? "asked" : "open") : "in"} />
        ))}
      </div>
      {whole && s.thoughts.length > 0 && (
        <>
          <h2 className="type-section mt-6 px-4 text-[20px]">I think…</h2>
          <div className="mt-2.5 flex flex-col gap-2 px-4 pb-6">
            {s.thoughts.map((t, i) => (
              <Guess key={t.who} t={t} at={!there ? "none" : at === "open" && i === 2 ? "open" : "in"} />
            ))}
          </div>
        </>
      )}
    </Phone>
  );
};

// ---------- the regular sheet ----------

const Beats = ({ at }: { at: 0 | 1 | 2 }) => (
  <span className="mb-5 flex items-center gap-1.5">
    {[0, 1, 2].map((i) => (
      <i key={i} className={`h-1 rounded-[2px] ${i === at ? "w-8 bg-foreground" : i < at ? "w-4 bg-foreground/60" : "w-4 bg-secondary"}`} />
    ))}
  </span>
);
/** Over the page it came from, as the app's sheets are. */
const Over = ({ under, title, children }: { under: ReactNode; title: string; children: ReactNode }) => (
  <div className="relative mx-auto h-[760px] w-[412px] overflow-hidden" data-frame>
    <div className="[&_[data-frame]]:!min-h-0" aria-hidden>
      {under}
    </div>
    <span className="absolute inset-0 bg-black/65" aria-hidden />
    <div className="absolute inset-x-0 bottom-0 rounded-t-[14px] bg-card px-4 pb-6 pt-2.5 text-foreground">
      <span aria-hidden className="mx-auto block h-1 w-10 rounded-full bg-white/25" />
      <div className="mb-4 mt-3 flex items-start justify-between gap-3">
        <h1 className="type-sheet-title [text-wrap:balance]">{title}</h1>
        <X className="mt-1 size-5 flex-none" aria-hidden />
      </div>
      {children}
    </div>
  </div>
);
/** Tapped into: that one alone, open or answered. */
export const One = ({ i, open = true }: { i: number; open?: boolean }) => {
  const a = useShow().asks[i];
  return (
    <Over under={<Went at={open ? "open" : "done"} />} title={a.past}>
      <p className={`-mt-2 mb-3 text-[16px] ${open ? "font-semibold" : "text-muted-foreground"}`}>{lineOf(a, open ? "open" : "in")}</p>
      <div className="relative isolate mb-3 h-[168px] overflow-hidden rounded-[4px]">
        <Poster p={a.p} className="absolute inset-0 -z-10" zoom={1.02} />
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <Side v a={a} out={open ? null : a.is} />
        <Side v={false} a={a} out={open ? null : a.is} />
      </div>
      <div className="mt-4 flex flex-col gap-2">
        <span className="flex h-[52px] items-center justify-center gap-2 rounded-[3px] bg-white/[.12] text-[16px] font-bold">{open ? "Ask ChatGPT just this one" : "Ask ChatGPT again"}</span>
        <span className="flex h-[52px] items-center justify-center gap-2 rounded-[3px] bg-white/[.12] text-[16px] font-bold">
          <Couch>Ask the couch</Couch>
        </span>
      </div>
    </Over>
  );
};
/** Before: three short lines and one button. `one`: about a single question, which is its title. */
export const Get = ({ one }: { one?: number }) => {
  const s = useShow();
  return (
    <Over under={<Went at={one === undefined ? "none" : "open"} />} title={one === undefined ? `Get Episode ${s.ep}’s answers` : s.asks[one].past}>
      <Beats at={0} />
      <ul className="space-y-1.5 text-[16px] leading-6">
        <li>{one === undefined ? "ChatGPT looks them up." : "ChatGPT looks up just this one."}</li>
        <li>It’s free, and you don’t need an account.</li>
      </ul>
      <Btn tone="must" wide className="mt-5 h-[52px]">
        Open ChatGPT
        <ExternalLink className="size-4" aria-hidden />
      </Btn>
      <p className="mt-2 text-center text-sm text-muted-foreground">If it shows the question and waits, tap its arrow to send.</p>
    </Over>
  );
};
export const GetLink = () => {
  const s = useShow();
  return (
    <Over under={<Went at="none" />} title="When ChatGPT’s done, tap its link">
      <Beats at={1} />
      <div className="rounded-[4px] bg-secondary p-3.5">
        <span className="block text-badge font-bold uppercase tracking-[0.06em] text-muted-foreground">In ChatGPT</span>
        <span className="mt-2 block text-row text-muted-foreground">Checked Episode {s.ep}.</span>
        <span className="mb-1 ml-1 mt-3 inline-block rounded-[2px] text-[19px] font-bold leading-7 underline decoration-2 underline-offset-4 outline-2 outline-offset-[6px] outline-foreground">Tap here to send the answers back to Game Your Show</span>
      </div>
      <p className="mt-5 flex min-h-[44px] items-center justify-center gap-2.5 text-row text-muted-foreground">
        <i className="size-2.5 rounded-full bg-foreground/70" aria-hidden />
        Waiting for ChatGPT’s answer
      </p>
    </Over>
  );
};

// ---------- ask the couch ----------

const Head = ({ title }: { title: string }) => (
  <div className="flex items-center justify-between px-4 pt-5">
    <span className="text-row font-bold">
      {title} <span className="font-normal text-white/75">Ep {useShow().ep}</span>
    </span>
    <X className="size-6" aria-hidden />
  </div>
);
const Say = ({ children, h, className = "" }: { children: ReactNode; h: number; className?: string }) => (
  <span className={`grid place-items-center rounded-[4px] bg-white/[.13] px-1 text-center font-extrabold leading-tight backdrop-blur-sm ${className}`} style={{ height: h }}>
    {children}
  </span>
);
/** You first: one question, three answers. */
export const SettleCard = ({ i = 4 }: { i?: number }) => {
  const a = useShow().asks[i];
  return (
    <Phone>
      <Behind p={a.p} />
      <Head title="Ask the couch" />
      <div className="absolute inset-x-0 bottom-0 px-4 pb-5">
        <h1 className="text-[36px] font-bold leading-[1.05] tracking-[-.015em] [text-wrap:balance]">{a.past}</h1>
        <div className="mt-6 grid grid-cols-2 gap-2">
          <Say h={88} className="text-[30px]">
            Yes
          </Say>
          <Say h={88} className="text-[30px]">
            No
          </Say>
          <Say h={58} className="col-span-2 text-[20px]">
            Not sure
          </Say>
        </div>
        <div className="mt-4 flex items-center gap-2.5">
          <Face who="rose" size={28} />
          <Face who="mo" size={28} />
          <span className="text-body-small font-semibold text-white/80">Then Rose and Mo get asked</span>
        </div>
      </div>
    </Phone>
  );
};
/** How it reaches everybody else: on Tonight, answered where it is. */
export const Asked = ({ i = 3 }: { i?: number }) => {
  const s = useShow();
  const a = s.asks[i];
  return (
    <Phone art={{ p: "back", h: 300, dim: 0.3 }}>
      <Bar back="Home" title="" />
      <div className="px-4 pt-[104px]">
        <h1 className="type-title text-[58px]">{s.name}</h1>
        <p className="mt-2 text-[16px] font-semibold">You’ve seen Episode {s.ep}</p>
      </div>
      <div className="mx-4 mt-5 overflow-hidden rounded-[6px] bg-card">
        <span className="relative isolate flex min-h-[132px] flex-col justify-between p-3.5">
          <Poster p={a.p} className="absolute inset-y-0 right-0 -z-10 w-[190px]" zoom={1.04} style={{ maskImage: "linear-gradient(90deg, transparent, #000 80%)" }} />
          <span className="flex items-center gap-2">
            <Face who="rose" size={26} />
            <b className="text-row font-semibold">Rose is asking</b>
          </span>
          <b className="max-w-[238px] text-[24px] font-bold leading-[1.08] tracking-[-.01em] [text-wrap:balance]">{a.past}</b>
        </span>
        <span className="grid grid-cols-3 gap-1.5 p-2.5 pt-0">
          {["Yes", "No", "Not sure"].map((w) => (
            <Say key={w} h={56} className="text-[17px]">
              {w}
            </Say>
          ))}
        </span>
      </div>
      <div className="px-4 pt-5">
        <Must end={`Ep ${s.ep + 1}`}>Watch along</Must>
      </div>
      <div className="mt-6 flex items-center justify-between px-4">
        <h2 className="type-section">The season so far</h2>
        <span className="text-detail text-muted-foreground">6 of 22</span>
      </div>
      <span className="mx-4 mt-3 flex gap-1">
        {Array.from({ length: 22 }, (_, k) => (
          <i key={k} className={`h-[34px] flex-1 rounded-[2px] ${k < s.ep ? "bg-foreground/80" : "bg-secondary"}`} />
        ))}
      </span>
    </Phone>
  );
};

/** Who said what, on the side they said it: the one it came out as lifted. */
const Sides = ({ saw, is }: { saw: Partial<Record<Who, boolean | null>>; is: boolean | null }) => (
  <div className="grid grid-cols-3 gap-2">
    {(
      [
        ["Yes", true],
        ["No", false],
        ["Not sure", null],
      ] as [string, boolean | null][]
    ).map(([t, v]) => {
      const mine = ALL.filter((w) => w in saw && saw[w] === v);
      return (
        <span key={t} className={`flex h-[104px] flex-col justify-between rounded-[4px] p-2.5 ${is !== null && v === is ? "chosen" : `bg-card ${mine.length ? "" : "text-muted-foreground"}`}`}>
          <b className="text-row font-bold">{t}</b>
          <span className="flex gap-1.5">
            {mine.map((w) => (
              <Face key={w} who={w} size={38} />
            ))}
          </span>
        </span>
      );
    })}
  </div>
);
/** Once most of you agree. */
export const Settled = ({ i = 4 }: { i?: number }) => {
  const a = useShow().asks[i];
  return (
    <Phone>
      <Behind p={a.p} h={420} />
      <Head title="Settled" />
      <div className="absolute inset-x-0 bottom-0 px-4 pb-5">
        <p className="text-[20px] font-semibold leading-tight">{a.past}</p>
        <h1 className="type-title mt-1 text-[112px] leading-[.84]">{a.is ? "Yes" : "No"}</h1>
        <div className="mt-5">
          <Sides saw={a.saw ?? {}} is={a.is} />
        </div>
        <h2 className="type-section mb-2 mt-5 text-[18px]">Who’d called it</h2>
        <div className="flex items-center gap-2">
          {ALL.map((w) => {
            const right = a.said[w] === a.is;
            return (
              <span key={w} className={`flex h-[54px] flex-1 items-center gap-2 rounded-[4px] bg-card px-2.5 ${right ? "" : "text-muted-foreground"}`}>
                <Face who={w} size={30} dim={!right} />
                <span className="min-w-0 leading-tight">
                  <span className="block truncate text-body-small">{PEOPLE[w].name}</span>
                  <b className={`type-num block text-[19px] ${right ? "text-good" : ""}`}>{right ? "+1" : "0"}</b>
                </span>
              </span>
            );
          })}
        </div>
        <Btn wide className="mt-4 h-[52px]">
          Done
        </Btn>
      </div>
    </Phone>
  );
};
/** One each: everybody else who's seen it breaks the tie. */
export const Split = ({ i = 3 }: { i?: number }) => {
  const a = useShow().asks[i];
  const [yes, no] = [41, 3];
  return (
    <Phone>
      <Behind p={a.p} h={420} />
      <Head title="You don’t agree" />
      <div className="absolute inset-x-0 bottom-0 px-4 pb-5">
        <h1 className="text-[31px] font-bold leading-[1.06] tracking-[-.015em] [text-wrap:balance]">{a.past}</h1>
        <div className="mt-4">
          <Sides saw={a.saw ?? {}} is={null} />
        </div>
        <div className="mt-3 rounded-[4px] bg-card p-4">
          <b className="flex items-center gap-2 text-[17px]">
            <Users className="size-5" aria-hidden />
            Everybody else breaks the tie
          </b>
          <span className="mt-4 flex h-[14px] gap-[3px]" aria-hidden>
            <i className="rounded-[2px] bg-foreground" style={{ flex: yes }} />
            <i className="rounded-[2px] bg-foreground/25" style={{ flex: no }} />
          </span>
          <span className="mt-2 flex items-baseline justify-between">
            <span className="text-row font-semibold">
              <b className="type-num text-[26px]">{yes}</b> say yes
            </span>
            <span className="text-row text-muted-foreground">
              <b className="type-num text-[20px]">{no}</b> say no
            </span>
          </span>
        </div>
        <p className="mt-4 text-[17px] font-bold">It’s a yes. You had it right.</p>
        <Btn wide className="mt-4 h-[52px]">
          Done
        </Btn>
      </div>
    </Phone>
  );
};
/** Somebody's own guess: everybody but them. */
export const SettleGuess = () => {
  const t = SHOWS.hp.thoughts[2];
  return (
    <Phone>
      <Behind p={t.p} h={500} />
      <Head title="Ask the couch" />
      <div className="absolute inset-x-0 bottom-0 px-4 pb-5">
        <span className="flex items-center gap-2.5">
          <Face who={t.who} size={34} />
          <b className="text-[17px]">Mo’s guess</b>
        </span>
        <h1 className="mt-2.5 text-[33px] font-bold leading-[1.06] tracking-[-.015em] [text-wrap:balance]">
          <span className="text-white/70">I think </span>
          {t.says}
        </h1>
        <div className="mt-6 grid grid-cols-3 gap-2">
          {["It happened", "Half of it", "It didn’t"].map((w) => (
            <Say key={w} h={88} className="text-[17px]">
              {w}
            </Say>
          ))}
          <Say h={58} className="col-span-3 text-[20px]">
            Not sure
          </Say>
        </div>
        <div className="mt-4 flex items-center gap-2.5">
          <Face who="rose" size={28} />
          <span className="text-body-small font-semibold text-white/80">Then Rose gets asked. Mo doesn’t.</span>
        </div>
      </div>
    </Phone>
  );
};

// ---------- the five, from ChatGPT ----------

/** What it really wrote for each of them, the morning these were drawn (scripts/dev-test/story-write-trial.js). */
const WROTE: Record<string, [string, Pic][]> = {
  hp: [
    ["Does Harry make magic happen without meaning to?", "harry"],
    ["Does Dumbledore investigate the Gringotts break-in again?", "albus"],
    ["Does Snape question Harry during a lesson?", "snape"],
    ["Does Ron mention Percy?", "ron"],
    ["Does Neville mention Trevor?", "neville"],
  ],
  scrubs: [
    ["Does J.D. have a daydream?", "jd"],
    ["Does Dr. Cox give J.D. a nickname?", "cox"],
    ["Does the Janitor play a prank on J.D.?", "janitor"],
    ["Does Turk mention food?", "turk"],
    ["Does Dr. Kelso eat a muffin?", "kelso"],
  ],
  st: [
    ["Does Joyce try to contact Will with lights?", "joyce"],
    ["Does Hopper investigate Hawkins Lab?", "hopper"],
    ["Do Mike and his friends search for Will?", "mike"],
    ["Does Hopper drink coffee?", "hopper"],
    ["Does Joyce smoke a cigarette?", "joyce"],
  ],
};
export const Wrote = () => {
  const s = useShow();
  return (
    <Phone art={{ p: "back", h: 230 }}>
      <Bar back="Back" />
      <div className="px-4 pt-6">
        <p className="type-kicker text-[13px]">Episode {s.ep}</p>
        <h1 className="type-title mt-1.5 text-[46px]">This week’s five</h1>
      </div>
      <div className="mt-5 flex flex-col gap-2 px-4">
        {WROTE[s.id].map(([q, p]) => (
          <div key={q} className="flex min-h-[74px] items-center gap-3 overflow-hidden rounded-[4px] bg-card pr-1.5">
            <Poster p={p} className="w-[62px] flex-none self-stretch" />
            <b className="min-w-0 flex-1 py-2 text-[15.5px] font-semibold leading-[1.22] [text-wrap:pretty]">{q}</b>
            <span className="grid size-11 flex-none place-items-center text-muted-foreground">
              <RefreshCw className="size-[18px]" aria-label="Another in its place" />
            </span>
          </div>
        ))}
      </div>
      <Foot>
        <Must end={`Ep ${s.ep}`}>Use these five</Must>
      </Foot>
    </Phone>
  );
};
