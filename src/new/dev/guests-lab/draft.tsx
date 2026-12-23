"use client";

// A draft where nobody shares (docs/design-round/guests-shape.md): its seats, asking for one, the wait with something to do, the organizer's
// one line, and what there is when it has its people: your own team beside theirs, or one of theirs to back. Survivor 49's real cast and
// points; who has whom is made up. Local development only.
import { useState } from "react";
import { Check, ChevronDown, ChevronRight, ChevronUp, Plus } from "lucide-react";
import { Btn } from "../../ui/parts";
import { Sheet } from "../../ui/sheet";
import { Asker, CAST, Face, Ground, Page, first, type Castaway } from "./ask";
import { Pet } from "./pet";
import { Bar, Fit } from "./room";

const SEATED = [
  { id: "g:conor", name: "Conor" },
  { id: "g:riley", name: "Riley" },
  { id: "g:casey", name: "Casey" },
  { id: "g:sam", name: "Sam" },
  { id: "g:joanna", name: "Joanna" },
];
const next = <ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />;
const who = (n: string) => CAST.find((c) => c.name.startsWith(n))!;

/** The seats, as many as there are: who's in one, and which are empty. A stranger sees animals, no names. */
function Seats({ names, you }: { names: boolean; you?: "asked" | "in" }) {
  return (
    <ul className="grid grid-cols-4 gap-x-2.5 gap-y-3" data-seats={you ?? "stranger"}>
      {Array.from({ length: 8 }, (_, i) => {
        const p = SEATED[i];
        const mine = !!you && i === SEATED.length;
        return (
          <li key={i} className="min-w-0 text-center text-detail font-semibold">
            {p ? (
              <span className="block [&>span]:!h-auto [&>span]:!w-full [&>span]:aspect-square">
                <Pet id={p.id} size={80} />
              </span>
            ) : mine ? (
              <span className={`block rounded-[3px] [&>span]:!h-auto [&>span]:!w-full [&>span]:aspect-square ${you === "in" ? "outline-[2.5px] outline-offset-2 outline-white" : "opacity-45"}`}>
                <Pet id="g:you" size={80} />
              </span>
            ) : (
              <span className="block aspect-square w-full rounded-[3px] bg-[rgba(6,8,12,.4)] shadow-[inset_0_0_0_2px_rgba(255,255,255,.34)]" />
            )}
            {names && <span className="mt-1.5 block truncate">{p ? p.name : mine ? (you === "in" ? "You" : "Asked") : " "}</span>}
          </li>
        );
      })}
    </ul>
  );
}

const Title = ({ lines }: { lines: string[] }) => (
  <h1 className="type-title mt-3 [text-shadow:0_6px_26px_rgba(0,0,0,.45)]">
    {lines.map((l) => (
      <span key={l} className="block">
        <Fit max={74}>{l}</Fit>
      </span>
    ))}
  </h1>
);

/** The link: how many seats, when, and the one thing to do. */
export function Seat() {
  return (
    <Page h={560}>
      <Asker line="Conor’s Survivor draft" />
      <Title lines={["3 seats left"]} />
      <p className="gl-20 mb-6 mt-3 font-semibold leading-snug">You each draft three castaways, and nobody else can have yours. It&rsquo;s on Tuesday at 8 PM.</p>
      <Seats names={false} />
      <div className="mt-auto pt-6">
        <Bar title="Ask for a seat" line="Conor picks who’s in" end={next} data="ask" />
      </div>
    </Page>
  );
}

/** Someone's list: who they'd take first. The draft takes the highest still there when they're away. */
function List({ start }: { start: Castaway[] }) {
  const [order, setOrder] = useState(start);
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= order.length) return;
    const o = [...order];
    [o[i], o[j]] = [o[j], o[i]];
    setOrder(o);
  };
  return (
    <ol data-list>
      {order.map((c, i) => (
        <li key={c.name} className="flex h-[58px] items-center gap-3 border-t border-white/15">
          <span className="type-num gl-22 w-5 text-white/70">{i + 1}</span>
          {/* eslint-disable-next-line @next/next/no-img-element -- a season's own photo the app ships */}
          <img src={c.photo!} alt="" className="size-11 rounded-[2px] object-cover" />
          <b className="min-w-0 flex-1 truncate text-body font-bold">{first(c.name)}</b>
          <button type="button" disabled={!i} aria-label={`${first(c.name)} up`} onClick={() => move(i, -1)} className="nd-press grid size-11 place-items-center disabled:opacity-25">
            <ChevronUp className="size-6" aria-hidden />
          </button>
          <button type="button" disabled={i === order.length - 1} aria-label={`${first(c.name)} down`} onClick={() => move(i, 1)} className="nd-press grid size-11 place-items-center disabled:opacity-25">
            <ChevronDown className="size-6" aria-hidden />
          </button>
        </li>
      ))}
    </ol>
  );
}
const WISH = ["Savannah", "Rizo", "Sage"].map(who);

/** Asked, then in: the same page, the same list, your seat filling in. */
export function Waiting({ seated }: { seated: boolean }) {
  return (
    <Page h={520}>
      <Asker line="Conor’s Survivor draft" />
      <Title lines={seated ? ["You’re in"] : ["You’ve asked"]} />
      <p className="gl-20 mb-5 mt-3 font-semibold leading-snug">{seated ? "The draft’s Tuesday at 8 PM. This same link takes you there." : "Conor picks who’s in. You’ll see it here, and we’ll email you."}</p>
      {/* Who's in is for whoever's in: someone who only asked sees animals. */}
      <Seats names={seated} you={seated ? "in" : "asked"} />
      <h2 className="gl-20 mb-2 mt-6 font-bold">{seated ? "Who you’d take first" : "Who would you take first?"}</h2>
      <List start={WISH} />
      <button type="button" className="nd-press mt-1 flex h-12 items-center gap-2 border-t border-white/15 text-row font-bold">
        <Plus className="size-5" aria-hidden />
        Add someone
      </button>
      <p className="mb-2 mt-1 text-body-small text-white/75">If you miss your turn on Tuesday, we take the first of these still free.</p>
      <button type="button" className="nd-press mt-auto h-12 self-center text-row font-bold underline underline-offset-4">
        {seated ? "Give up my seat" : "Stop asking"}
      </button>
    </Page>
  );
}

/** What the organizer sees, once however many ask: by name, never by who tapped first. */
export function LetIn() {
  const asks = [
    { id: "g:jo", name: "Joanna", note: "Not the Joanna on your couch" },
    { id: "g:mo", name: "Mo" },
    { id: "g:priya", name: "Priya" },
    { id: "g:you", name: "Theo" },
  ];
  const [said, setSaid] = useState<Record<string, boolean>>({ "g:priya": true });
  const left = 3 - Object.values(said).filter(Boolean).length;
  const wants = asks.length - Object.values(said).filter(Boolean).length;
  return (
    <>
      <div className="relative isolate h-[100svh] bg-background">
        <Ground h={420} />
      </div>
      <Sheet open onOpenChange={() => {}} title={wants ? `${wants} ${wants > 1 ? "people want" : "person wants"} in` : "Nobody’s waiting"} subtitle={left ? `${left} ${left > 1 ? "seats" : "seat"} left` : "Every seat’s taken"}>
        <ul data-let-in>
          {asks.map((a) => (
            <li key={a.id} className="flex min-h-[64px] items-center gap-3 border-t border-border py-2 first:border-t-0">
              <Pet id={a.id} size={36} />
              <span className="min-w-0 flex-1">
                <b className="block truncate text-body font-bold">{a.name}</b>
                {a.note && <span className="block text-body-small leading-tight text-muted-foreground">{a.note}</span>}
              </span>
              {said[a.id] ? (
                <button type="button" onClick={() => setSaid({ ...said, [a.id]: false })} className="nd-press flex h-11 items-center gap-1.5 px-2 text-row font-bold text-good">
                  <Check className="size-4" strokeWidth={3} aria-hidden />
                  In
                </button>
              ) : (
                <Btn className="!h-11" disabled={!left} onClick={() => setSaid({ ...said, [a.id]: true })}>
                  Let in
                </Btn>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-body-small text-muted-foreground">Whoever you leave can pick their own team and play along. They aren&rsquo;t told no.</p>
      </Sheet>
    </>
  );
}

/** It has its people: full, or this person wasn't one of them. The same words, true of both, and a way to play. */
export function HasItsPeople() {
  return (
    <Page h={620}>
      <Asker line="Conor’s Survivor draft" />
      <Title lines={["The draft’s", "all set"]} />
      <p className="gl-22 mt-5 max-w-[26ch] font-bold leading-snug">Pick your own three and see if you&rsquo;d beat them.</p>
      <div className="mt-5 grid grid-cols-3 gap-2">
        {["Alex", "Jawan", "Savannah"].map(who).map((c) => (
          <Face key={c.name} c={c} />
        ))}
      </div>
      <p className="mt-3 text-body text-white/85">Anyone can have anyone, theirs too.</p>
      <div className="mt-auto pt-6">
        <Bar title="Pick your team" line="12 people are playing along" end={next} />
        <button type="button" className="nd-press mt-1 flex h-[54px] w-full items-center justify-between border-b border-white/15 text-body font-bold">
          Or choose whose team wins
          <ChevronRight className="size-5" aria-hidden />
        </button>
        <button type="button" className="nd-press flex h-[54px] w-full items-center justify-between text-body font-bold">
          Tell me if a seat opens
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>
    </Page>
  );
}

const TEAMS = [
  { id: "g:conor", name: "Conor", team: ["Sophi", "Steven", "Nate"] },
  { id: "g:joanna", name: "Joanna", team: ["Savannah", "Jawan", "MC"] },
  { id: "g:riley", name: "Riley", team: ["Rizo", "Kristina", "Matt"] },
  { id: "g:casey", name: "Casey", team: ["Sage", "Alex", "Jake"] },
  { id: "g:sam", name: "Sam", team: ["Sophie", "Shannon", "Jason"] },
].map((t) => ({ ...t, cast: t.team.map((n) => CAST.find((c) => first(c.name) === n)!) }));
const sum = (cs: Castaway[]) => cs.reduce((n, c) => n + c.total, 0);

/** Your team among the drafted ones, on one scale; and where that puts you with everyone playing along. */
export function Beside() {
  const mine = { id: "g:you", name: "You", you: true, cast: ["Savannah", "Kristina", "Shannon"].map(who) };
  const rows = [...TEAMS.map((t) => ({ ...t, you: false })), mine].map((t) => ({ ...t, n: sum(t.cast) })).sort((a, b) => b.n - a.n);
  const place = rows.findIndex((r) => r.you) + 1;
  const max = rows[0].n;
  return (
    <Page h={420}>
      <Asker line="Conor’s Survivor draft" />
      <Title lines={[`You’d be ${["1st", "2nd", "3rd", "4th", "5th", "6th"][place - 1]}`]} />
      <p className="gl-20 mb-4 mt-3 font-semibold leading-snug">Against the five who drafted, on points.</p>
      <ol data-beside>
        {rows.map((r) => (
          <li key={r.id} className={`-mx-4 px-4 py-3 ${r.you ? "chosen" : "border-t border-white/12"}`}>
            <span className="flex items-center gap-2.5">
              <Pet id={r.id} size={30} />
              <b className="min-w-0 flex-1 truncate text-body font-bold">{r.name}</b>
              <span className="flex gap-1">
                {r.cast.map((c) => (
                  // eslint-disable-next-line @next/next/no-img-element -- a season's own photo the app ships
                  <img key={c.name} src={c.photo!} alt={first(c.name)} className={`size-[30px] rounded-[2px] object-cover ${(c.exitEp ?? 99) < 13 ? "opacity-60 grayscale" : ""}`} />
                ))}
              </span>
              <b className={`type-num gl-26 w-[46px] text-right ${r.you ? "" : "text-white/80"}`}>{r.n}</b>
            </span>
            <span aria-hidden className="mt-2 block h-2 bg-white/10">
              <span className="block h-full" style={{ width: `${(r.n / max) * 100}%`, background: r.you ? "#fff" : "rgba(255,255,255,.42)" }} />
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-5 flex items-baseline justify-between text-body font-bold">
        Among the 12 playing along
        <span className="type-num gl-26">4th</span>
      </p>
      <p className="mt-2 text-body-small text-white/75">The faces in grey went home before the finale.</p>
    </Page>
  );
}

/** One tap: whose team you ride with. */
export function Back() {
  const [on, setOn] = useState<string | null>("g:joanna");
  const backers: Record<string, number> = { "g:conor": 9, "g:joanna": 14, "g:riley": 3, "g:casey": 2, "g:sam": 1 };
  return (
    <Page h={420}>
      <Asker line="Conor’s Survivor draft" />
      <Title lines={["Who’s going to", "win this?"]} />
      <p className="mb-4 mt-3 text-body font-semibold text-white/90">Choose one. When they win, so do you.</p>
      <div role="radiogroup" className="overflow-hidden rounded-[4px] bg-[#131824]">
        {TEAMS.map((t) => (
          <button key={t.id} type="button" role="radio" aria-checked={on === t.id} onClick={() => setOn(t.id)} className={`nd-press relative flex h-[84px] w-full items-center gap-3 border-t border-white/12 pr-3 text-left first:border-t-0 ${on === t.id ? "chosen" : ""}`}>
            {on === t.id && <i aria-hidden className="absolute inset-x-0 top-0 z-10 block h-[3px] bg-white" />}
            {on === t.id && <span className="type-label absolute left-0 top-[3px] z-10 bg-[#06080c]/80 px-2 py-1 text-white">Your pick</span>}
            <span className="flex h-full flex-none">
              {t.cast.map((c) => (
                // eslint-disable-next-line @next/next/no-img-element -- a season's own photo the app ships
                <img key={c.name} src={c.photo!} alt={first(c.name)} className="h-full w-[54px] object-cover" />
              ))}
            </span>
            <span className="min-w-0 flex-1">
              <b className="gl-20 block font-bold">{t.name}</b>
              <span className="block text-body-small text-white/75">{on === t.id ? `You and ${backers[t.id]} others` : `${backers[t.id]} with them`}</span>
            </span>
          </button>
        ))}
      </div>
    </Page>
  );
}
