"use client";

// How a game played with films ended: who won, the film that won it for them, everybody's side by side with what each won, and every award of the night with whose it was.
import { ChevronRight } from "lucide-react";
import { useApp } from "../app";
import { awardsOf, Wide } from "../end";
import { calledIt, listed, nightOf, onTop, ord, points, possessive, stillOut, winnersOf, type Award } from "../model";
import { Places, mostOf, named } from "../night";
import { Face, Faces, FitLine, Lettering, Thumb, Top } from "../parts";
import { filmsIn, handOf, wonOf, wordsFor } from "./films";
import { Table } from "./parts";

export function FilmEnd() {
  const { b, couch, go, up, homeName } = useApp(), { page } = b, f = filmsIn(b)!, w = wordsFor(f.are);
  const people = page.people.filter((p) => p.playing), [x, y] = people, me = people.find((p) => p.you), night = nightOf(b);
  const level = !!y && x.points === y.points, shared = level && x.place === y.place, even = people.filter((p) => p.points === x?.points && p.place === x.place);
  const settled = level && !shared && page.settledBy ? b.byKey[page.settledBy] : null;
  const title = !x ? "That’s the night" : onTop(shared ? named(even) : x.name, { many: shared, you: x.you, waits: page.waits });
  const how = !x ? "Nobody was dealt any." : shared ? page.waits ? `${points(x.points)} each so far.` : `${points(x.points)} each, and nothing told you apart.` : settled ? `Level with ${y.you ? "you" : y.name} on ${x.points}. ${settled.called} settled it.` : y ? `${points(x.points)}, ${x.points - y.points} more than ${y.you ? "you" : y.name}.` : `${points(x.points)}.`;
  const top = x && handOf(f, x).map((z) => ({ z, n: wonOf(f, z, x) })).sort((p, q) => q.n - p.n || q.z.up.length - p.z.up.length)[0], best = page.couchAwards[0];
  return (
    <main data-at="end" className="mx-auto min-h-full max-w-[480px] bg-background pb-10">
      <Top back={homeName} onBack={() => up("your-ballot")} />
      <div className="px-4 pt-1">
        <h1 className="type-title bal-in"><FitLine two="first" sizes={[68, 60, 52, 44]} least={34} leading={0.86}>{title}</FitLine></h1>
        <p className="type-body mt-2.5 font-semibold [text-wrap:balance]">{how}{x ? stillOut(page.waits) : ""}{me?.place && me.place > 1 && !(me === y && !shared && !settled) ? ` ${page.waits ? "You’re" : "You came"} ${ord(me.place)}.` : ""}</p>
      </div>
      {people.length > 1 && <div className="mt-3"><Places people={people} most={mostOf(people, 1)} h={150} /></div>}
      {!!top?.n && (
        <Wide n={top.z.n} className="mt-6" onClick={() => go("film", top.z.key)}>
          <Lettering n={top.z.n} w={230} h={62} left /><span className="type-row mt-3">won {top.n} of {x.you ? "your" : possessive(x.name)} {x.points}</span>
        </Wide>
      )}
      {best && <Wide a={b.byKey[best.award]} keyOf={best.gave[0]} className={top?.n ? "mt-[3px]" : "mt-6"} onClick={() => go("awards")}><b className="type-title block max-w-[300px]"><FitLine two="first" leading={0.92} sizes={[34, 30]}>{awardsOf(couch?.name, people.length < 2)}</FitLine></b><span className="type-row mt-2.5 flex items-center gap-1">Who your couch would have given them to<ChevronRight className="size-5 flex-none" aria-hidden /></span></Wide>}
      <h2 className="type-section mb-3 mt-7 px-4">{w.all}</h2>
      {people.length < 7 && <div className="flex gap-0.5 px-2 pb-2.5 min-[400px]:gap-1 min-[400px]:px-3">{people.map((p) => <span key={p.id} className="flex min-w-0 flex-1 items-center gap-1.5"><Face f={p} size={30} /><b className="type-num text-num">{p.points}</b></span>)}</div>}
      <Table rows={people.map((p) => ({ f: p, n: p.points, films: handOf(f, p) }))} h={people.length < 7 ? 470 : undefined} onTap={(k) => go("film", k)} />
      <div className="mb-3 mt-7 flex items-baseline justify-between px-4"><h2 className="type-section">The whole night</h2>{me && <span className="type-small text-muted-foreground">{me.right} of {night.length} yours</span>}</div>
      <Given night={night} />
    </main>
  );
}
/** Every award, who won it, and whose that was. */
function Given({ night }: { night: Award[] }) {
  const { b, go } = useApp();
  return (
    <div>
      {[...night].reverse().map((a) => {
        const won = winnersOf(a), who = calledIt(b, a);
        return (
          <button key={a.key} type="button" data-row={a.key} onClick={() => go("winner", a.key)} className="flex min-h-[62px] w-full items-stretch gap-3 border-b border-card pr-4 text-left">
            <span className="flex flex-none gap-[2px]">{won.slice(0, 2).map((n) => <Thumb key={n.key} n={n} size="w185" named={false} className={`h-full min-h-[62px] ${won.length > 1 ? "w-[30px]" : "w-[62px]"}`} />)}</span>
            <span className="flex min-w-0 flex-1 flex-col justify-center py-2"><span className="type-small text-muted-foreground">{a.short}</span><b className="type-sub mt-0.5 block font-semibold">{listed(won.map((n) => n.name))}</b></span>
            <span className="flex flex-none items-center">{who.length ? <Faces who={who} size={30} max={4} /> : <i className="block h-[2px] w-3 bg-[#2a3346]" />}</span>
          </button>
        );
      })}
    </div>
  );
}
