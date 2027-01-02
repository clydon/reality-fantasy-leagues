"use client";

// How it ended: who won, how the favorites did, the ones nobody was expecting, and everybody's whole ballot side by side. And who your couch would have given them to.
import { Check, ChevronRight, Send } from "lucide-react";
import { useApp } from "./app";
import { Art } from "./award";
import { calledIt, hasIn, isUpset, listed, madeOf, nightOf, nomineeOf, onTop, ord, paidTo, paysFor, points, stillOut, winnersOf, type Award, type Friend, type Nominee } from "./model";
import { FilmEnd } from "./films/end";
import { Places, mostOf, named } from "./night";
import { Faces, Face, FitLine, Lettering, Press, Small, Thumb, Top, unpictured } from "./parts";
import { useTint } from "./pictures";

const SIDE = "absolute inset-0 bg-[linear-gradient(90deg,rgba(6,9,14,.9),rgba(6,9,14,.25))]";

/** However it was played. */
export const End = () => (useApp().b.page.films ? <FilmEnd /> : <BallotEnd />);
function BallotEnd() {
  const { b, couch, go, up } = useApp(), { page } = b;
  const people = page.people.filter((p) => p.playing), [x, y] = people, me = people.find((p) => p.you), alone = people.length < 2;
  const night = nightOf(b), of = night.length, long = page.longShots;
  const sum = (p: Friend) => (long ? points(p.points) : `${p.points} of ${of}`), level = !!y && x.points === y.points, shared = level && x.place === y.place;
  const even = people.filter((p) => p.points === x?.points && p.place === x.place);
  const settled = level && !shared && page.settledBy ? b.byKey[page.settledBy] : null;
  const title = !x ? "That’s the night" : alone ? (long ? points(x.points) : `${x.points} of ${of}`) : onTop(shared ? named(even) : x.name, { many: shared, you: x.you, waits: page.waits });
  const how = !x ? "Nobody here picked any." : alone ? (long ? `${x.right} of ${of} right.` : "right.") : shared ? page.waits ? `${sum(x)} each so far.` : `${sum(x)} each, and nothing told you apart.` : settled ? `Level with ${y.you ? "you" : y.name} on ${x.points}. ${settled.called} settled it.` : `${sum(x)}, ${x.points - y.points} more than ${y.you ? "you" : y.name}.`;
  const mine = me && madeOf(b, me), favs = page.favorites, upsets = night.filter(isUpset).reverse();
  const beat = favs ? people.filter((p) => favs.beat.some((q) => q.id === p.id)) : [];
  // The one only you had: one nobody was expecting first, then whatever pays most.
  const only = me && !alone ? night.filter((a) => { const c = calledIt(b, a); return c.length === 1 && c[0].you; }).sort((p, q) => Number(isUpset(q)) - Number(isUpset(p)) || paysFor(q, q.pick!) - paysFor(p, p.pick!))[0] : null;
  const ours = people.some((p) => madeOf(b, p).ours);
  const best = page.couchAwards[0];
  return (
    <main data-at="end" className="mx-auto min-h-full max-w-[480px] bg-background pb-10">
      <Top back="Your ballot" onBack={() => up("your-ballot")} />
      <div className="px-4 pt-1">
        <h1 className="type-title bal-in"><FitLine two="first" sizes={[68, 60, 52, 44]} least={34} leading={0.86}>{title}</FitLine></h1>
        <p className="type-body mt-2.5 font-semibold [text-wrap:balance]">{how}{x ? stillOut(page.waits) : ""}{me?.place && me !== x && me.place > 1 && !(me === y && !shared && !settled) ? ` ${page.waits ? "You’re" : "You came"} ${ord(me.place)}.` : ""}</p>
        {mine && !!mine.ours && <p data-made className="type-body mt-1.5 text-[#c9d1e0] [text-wrap:balance]">You got {mine.mine} of your own {mine.own}. Our guesses got {mine.guessed} of {mine.ours}.</p>}
      </div>
      {!alone && <div className="mt-3"><Places people={people} most={mostOf(people)} h={150} ink={ours ? (p) => madeOf(b, p).paid : undefined} /></div>}
      {ours && !alone && <p className="type-small mt-2.5 flex items-center gap-2 px-4 text-[#c9d1e0]"><i aria-hidden className="bal-ink block h-[12px] w-[22px]" />Our guesses, where somebody left one</p>}
      {(favs || !!upsets.length) && (
        <section data-favorites className="mt-6 border-t border-border pt-4">
          {favs && <p className="type-row px-4 [text-wrap:balance]">{favs.of === b.awards.length ? `The favorites got ${favs.right} of ${favs.of}.` : `${favs.of} of the ${b.awards.length} awards had a favorite, and ${favs.right} of those won.`} <span className="font-normal text-[#c9d1e0]">{!beat.length ? (alone ? "You didn’t beat them." : "Nobody beat them.") : beat.length === people.length && !alone ? "All of you beat them." : `${named(beat)} beat them.`}</span></p>}
          {!!upsets.length && (
            <>
              <h2 className="type-section mb-3 mt-5 px-4">{upsets.length === 1 ? "The upset" : "The upsets"}</h2>
              <div className={`flex gap-[3px] ${upsets.length > 4 ? "bal-swipe overflow-x-auto" : ""}`}>{upsets.map((a, i) => <Small key={a.key} a={a} n={winnersOf(a)[0]} i={i} who={alone ? [] : calledIt(b, a)} className={`h-[156px] ${upsets.length > 4 ? "w-[104px] flex-none" : "min-w-0 max-w-[150px] flex-1"}`} onClick={() => go("winner", a.key)} />)}</div>
            </>
          )}
        </section>
      )}
      {only && <Wide a={only} className="mt-6" onClick={() => go("winner", only.key)}><b className="type-title"><FitLine sizes={[34]}>Only you had it</FitLine></b><span className="mt-3 block"><Name a={only} keyOf={only.pick!} /></span><span className="type-row mt-2.5">{only.called}</span></Wide>}
      {best && <Wide a={b.byKey[best.award]} keyOf={best.gave[0]} className={only ? "mt-[3px]" : "mt-6"} onClick={() => go("awards")}><b className="type-title block max-w-[300px]"><FitLine two="first" leading={0.92} sizes={[34, 30]}>{awardsOf(couch?.name, alone)}</FitLine></b><span className="type-row mt-2.5 flex items-center gap-1">{alone ? "Who you’d have given them to" : "Who your couch would have given them to"}<ChevronRight className="size-5 flex-none" aria-hidden /></span></Wide>}
      <div className="mb-3 mt-7 flex items-baseline justify-between px-4"><h2 className="type-section">The whole night</h2>{me && <span className="type-small text-muted-foreground">{me.right} of {of} right</span>}</div>
      <Grid people={people} night={night} />
      {me?.playing && <div className="px-4 pt-6"><Press className="w-full" onClick={() => go("send")}><Send className="size-[18px]" aria-hidden />Send how it went</Press></div>}
    </main>
  );
}
export const awardsOf = (name: string | undefined, alone: boolean) => (alone || !name ? "Your own awards" : `The ${name.replace(/^the /i, "")} Awards`);
function Name({ a, keyOf }: { a: Award; keyOf: string }) {
  const n = nomineeOf(a, keyOf)!;
  return n.kind === "work" ? <Lettering n={n} w={190} h={46} left /> : <b className="type-bar-title">{n.name}</b>;
}
/** One across the whole width: the picture of whoever it was, and what it's about over it. */
export function Wide({ a, n: of, keyOf, onClick, className, children }: { a?: Award; /** itself, where it isn't up for one award */ n?: Nominee; keyOf?: string; onClick: () => void; className: string; children: React.ReactNode }) {
  const n = of ?? nomineeOf(a, keyOf ?? a?.pick), tint = useTint(n);
  return (
    <button type="button" onClick={onClick} className={`nd-press relative block h-[172px] w-full overflow-hidden text-left ${className}`} style={{ background: tint }}>
      {n && <Thumb n={n} still={n.kind !== "person"} named={false} className={n.kind === "person" ? "!absolute inset-y-0 right-0 w-[62%]" : "absolute inset-0"} />}
      <i aria-hidden className={SIDE} />
      <span className="absolute inset-y-0 left-4 right-4 flex flex-col justify-center">{children}</span>
    </button>
  );
}

/** What it goes by in a place the size of a stamp: a surname, or what a title starts with. */
const inShort = (n: Nominee) => { const w = n.name.split(/: | \(/)[0].split(" "); if (n.kind === "person") return w[w.length - 1]; const t = w.length > 1 && /^(the|a|an)$/i.test(w[0]) ? w.slice(1) : w; let k = 1; while (k < t.length && t.slice(0, k + 1).join(" ").length <= 15) k++; return t.slice(0, k).join(" "); };

/** Everybody's whole ballot, side by side: a row an award, a column a person, lit where they had it, and in the guesses' ink where it was our guess. One nobody had says who won it. */
function Grid({ people, night }: { people: Friend[]; night: Award[] }) {
  const { b, go } = useApp(), long = b.page.longShots;
  const cols = [...people].sort((p, q) => Number(q.you) - Number(p.you)), wide = cols.length > 6;
  return (
    <div data-grid className="bal-swipe overflow-x-auto">
      <div style={{ minWidth: wide ? 132 + cols.length * 44 : undefined }}>
        <div className="flex items-end border-b border-border pb-2"><span className="sticky left-0 z-10 w-[132px] flex-none self-stretch bg-background" />{cols.map((p) => <span key={p.id} className="flex min-w-0 flex-1 flex-col items-center gap-1"><Face f={p} size={30} /><b className="type-num text-row">{p.points}</b></span>)}</div>
        {[...night].reverse().map((a) => {
          const won = winnersOf(a), none = !cols.some((p) => paidTo(b, a, p));
          return (
            <button key={a.key} type="button" data-row={a.key} aria-label={`${a.called}: ${listed(won.map((n) => n.name))} won`} onClick={() => go("winner", a.key)} className="flex min-h-[54px] w-full items-stretch border-b border-card text-left">
              <span className="sticky left-0 z-10 flex w-[132px] flex-none flex-col justify-center bg-background py-1.5 pl-4 pr-1"><b className="type-small block font-semibold leading-[1.15]">{a.short}</b>{none && <span className="type-small mt-[3px] block leading-[1.15] text-muted-foreground">{listed(won.map((n) => n.name))} won</span>}</span>
              {cols.map((p) => {
                const had = hasIn(b, a, p), n = nomineeOf(a, had?.key), hit = !!had && a.won!.winners.includes(had.key);
                return (
                  <span key={p.id} className="flex min-w-0 flex-1 items-center justify-center px-[2px] py-[3px]">
                    {n ? (
                      <span data-has={n.key} data-left={had!.left || undefined} className="relative block h-full w-full max-w-[42px] overflow-hidden">
                        <Thumb n={n} size="w185" named={false} className={`absolute inset-0 ${hit ? (had!.left ? "bal-guess" : "") : had!.left ? "opacity-[.14] grayscale" : "opacity-[.38] grayscale"}`} />
                        {unpictured(n) && <b aria-hidden className={`type-caption absolute inset-x-[3px] top-[7px] block ${hit ? "" : "text-muted-foreground"}`}><FitLine two="first" least={7} leading={0.95} className="name-gap" sizes={[11, 10]}>{inShort(n)}</FitLine></b>}
                        {hit && <><i aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-good" /><b className="type-num text-body-small absolute bottom-0 right-0 bg-good px-1 py-[1px] text-good-foreground">{long ? paidTo(b, a, p) : <Check className="size-[13px]" strokeWidth={4} aria-hidden />}</b></>}
                      </span>
                    ) : <i className="block h-[2px] w-3 bg-[#2a3346]" />}
                  </span>
                );
              })}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The couch's own awards: who you say deserved each one, beside who really got it. */
export function CouchAwards() {
  const { b, couch, go, up } = useApp(), list = b.page.couchAwards, people = b.page.people, alone = people.length < 2;
  const row = (x: (typeof list)[number]) => { const a = b.byKey[x.award], n = nomineeOf(a, x.gave[0])!; return { ...x, a, n, who: (a.deserved?.on?.[x.gave[0]] ?? []).flatMap((id) => people.find((p) => p.id === id) ?? []), got: x.got.flatMap((k) => nomineeOf(a, k) ?? []) }; };
  const [top, ...rest] = list.map(row), differ = rest.filter((x) => !x.same), agree = rest.filter((x) => x.same);
  const tint = useTint(top?.n), show = `The ${b.page.night.name.replace(/^the /i, "")}`;
  if (!top) return null;
  return (
    <main data-at="awards" className="mx-auto min-h-full max-w-[480px] bg-background pb-10">
      <section className="relative h-[600px] overflow-hidden" style={{ background: tint }}>
        <div className="absolute inset-0"><Art n={top.n} named={false} /></div>
        <i aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(6,9,14,.78),rgba(6,9,14,.15)_38%,transparent_48%,rgba(6,9,14,.75)_78%,var(--background))]" />
        <Top back="How it ended" onBack={() => up("end")} />
        <h1 className="type-title relative px-4 pt-1"><FitLine two="first" sizes={awardsOf(couch?.name, alone).length > 18 ? [44, 40, 36] : [62, 56, 50, 44]} least={28} leading={0.86}>{awardsOf(couch?.name, alone)}</FitLine></h1>
        <div className="absolute inset-x-4 bottom-3">
          <span className="type-bar-title block">{top.a.called}</span>
          <div className="mt-3">{top.n.kind === "work" ? <Lettering n={top.n} w={330} h={104} left /> : <b className="type-title"><FitLine two sizes={[56, 50, 44]} leading={0.88}>{top.n.name}</FitLine></b>}</div>
          {!alone && <div className="mt-4 flex items-center gap-3"><Faces who={top.who} size={34} max={8} lap={6} /><span className="type-row">{top.who.length === people.length ? "All of you" : `${top.who.length || top.said} of you`}</span></div>}
          {!top.same && top.got[0] && <p className="type-sub mt-3.5 flex items-center gap-2.5 text-[#c9d1e0]"><Thumb n={top.got[0]} size="w185" named={false} className="h-[40px] w-[30px] flex-none rounded-[2px]" />{show} gave it to {listed(top.got.map((n) => n.name))}</p>}
        </div>
      </section>
      <div className="mt-[3px] space-y-[3px]">
        {differ.map(({ a, n, who, got }, i) => {
          const flip = i % 2 === 1;
          return (
            <button type="button" key={a.key} data-differ={a.key} onClick={() => go("winner", a.key)} className="relative block h-[216px] w-full overflow-hidden text-left">
              <span className={`absolute inset-y-0 block w-[72%] overflow-hidden bg-card ${flip ? "right-0 [clip-path:polygon(44px_0,100%_0,100%_100%,0_100%)]" : "left-0 [clip-path:polygon(0_0,100%_0,calc(100%_-_44px)_100%,0_100%)]"}`}>
                <Thumb n={n} still={n.kind !== "person"} named={false} className="absolute inset-0" /><i aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,transparent_34%,rgba(6,9,14,.92))]" />
                <span className={`absolute bottom-3 block ${flip ? "left-7 right-4 text-right" : "left-4 right-12"}`}><span className="type-small font-semibold">{a.called}</span>{n.kind === "work" && n.lettering ? <span className={`mt-1.5 flex ${flip ? "justify-end" : ""}`}><Lettering n={n} w={210} h={56} left={!flip} /></span> : <b className="type-title mt-1 block"><FitLine two="first" leading={0.88} sizes={[38, 34, 30, 26]} least={22}>{n.name}</FitLine></b>}</span>
                {!alone && <span className={`absolute top-3 ${flip ? "right-4" : "left-4"}`}><Faces who={who} size={30} max={6} /></span>}
              </span>
              <span className={`absolute inset-y-0 block w-[35%] overflow-hidden ${flip ? "left-0 [clip-path:polygon(0_0,100%_0,calc(100%_-_44px)_100%,0_100%)]" : "right-0 [clip-path:polygon(44px_0,100%_0,100%_100%,0_100%)]"}`}>
                {got[0] && <Thumb n={got[0]} size="w342" named={false} className="absolute inset-0 opacity-45 grayscale" />}<i aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,transparent_30%,rgba(6,9,14,.9))]" />
                <span className={`type-small absolute bottom-3 block leading-[1.2] ${flip ? "left-3 right-10 text-left" : "left-6 right-3 text-right"}`}><span className="text-[#c9d1e0]">It went to</span><b className="mt-0.5 block font-semibold">{listed(got.map((x) => x.name))}</b></span>
              </span>
            </button>
          );
        })}
      </div>
      {!!agree.length && <><h2 className="type-title mb-3 mt-8 px-4"><FitLine sizes={[34, 30]}>{`They got ${agree.length} right`}</FitLine></h2><div className="grid grid-cols-4 gap-[3px]">{agree.map(({ a, n }, i) => <Small key={a.key} a={a} n={n} i={i} className="h-[140px]" onClick={() => go("winner", a.key)} />)}</div></>}
    </main>
  );
}
