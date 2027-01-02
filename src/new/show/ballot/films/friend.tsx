"use client";

// You and one friend, in a game played with films: every award where one of yours meets one of theirs, and the whole of their hand.
import { useState } from "react";
import { Btn } from "../../../ui/parts";
import { useApp } from "../app";
import { useHere } from "../data";
import { Half } from "../friend";
import { hasIn, listed, nomineeOf, possessive, type Award, type Friend } from "../model";
import { Face, FitLine, Top } from "../parts";
import { filmsIn, handOf, wordsFor } from "./films";
import { Hand } from "./parts";

export function FilmFriend({ f }: { f: Friend }) {
  const { b, seasonId, leagueId, go, up, homeName } = useApp(), x = filmsIn(b)!, w = wordsFor(x.are), me = b.you, { begun } = b.page.night;
  const here = useHere(seasonId, leagueId);
  const mine = handOf(x, me), theirs = handOf(x, f), same = mine.filter((y) => theirs.includes(y));
  // (An award where what each of you has for it is the same film's isn't a meeting.)
  const met = me ? b.awards.flatMap((a) => {
    const [p, q] = [hasIn(b, a, me), hasIn(b, a, f)].map((h) => nomineeOf(a, h?.key));
    return p && q && p.key !== q.key && !p.films?.some((k) => q.films?.includes(k)) ? [{ a, yours: p, his: q }] : [];
  }) : [];
  const [tab, setTab] = useState<"meet" | "theirs">(me && mine.length ? "meet" : "theirs");
  const lit = (a: Award, key: string) => (a.won ? (a.won.winners.includes(key) ? "won" as const : "lost" as const) : null);
  const won = (who: "yours" | "his") => met.filter((m) => m.a.won?.winners.includes(m[who].key)).length, given = met.some((m) => m.a.won);
  const open = (a: Award) => go(a.won ? "winner" : "award", a.key);
  return (
    <main data-at="friend" className="mx-auto min-h-full max-w-[480px] bg-background pb-10">
      <Top back={homeName} onBack={() => up("your-ballot")} />
      <div className="flex items-center gap-4 px-4 pb-4 pt-1">
        <span className="flex flex-none">{me && <Face f={me} size={64} />}<Face f={f} size={64} style={{ marginLeft: me ? -10 : 0 }} /></span>
        <span className="min-w-0 flex-1"><h1 className="type-title"><FitLine two="first" leading={0.9} sizes={[38, 34, 30, 26]}>{me ? `You and ${f.name}` : f.name}</FitLine></h1><span className="type-row mt-1.5 block text-balance text-[#c9d1e0]">{!me ? `Up for ${f.picked} of the ${b.awards.length} awards` : !met.length ? "Never up for the same award" : given ? `Against each other: ${won("yours")} to ${won("his")}` : `Up against each other ${met.length === 1 ? "once" : `${met.length} times`}`}</span></span>
      </div>
      {f.phone && <p className="type-small px-4 pb-3 text-[#c9d1e0]">{f.yours ? `${f.name} is here on your phone.` : `On ${possessive(f.phone)} phone.`}</p>}
      {f.yours && !begun && <div className="px-4 pb-4"><Btn wide data-take-off action={async () => { await here.drop(f.id); up("your-ballot"); }}>Take {f.name} off</Btn></div>}
      {!!mine.length && <div className="mx-4 mb-3 grid grid-cols-2 gap-1 rounded-[4px] bg-card p-1">{([["meet", "Against each other"], ["theirs", w.theirs(f.name)]] as const).map(([k, t]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={`type-button min-h-11 min-w-0 truncate rounded-[3px] px-2 ${tab === k ? "chosen" : "text-muted-foreground"}`}>{t}</button>)}</div>}
      {tab === "meet" ? (
        <div className="space-y-2.5">
          {!!same.length && <p data-same={same.length} className="type-body px-4 pb-1 text-[#c9d1e0]">You&rsquo;ve both got {listed(same.map((y) => y.n.name))}.</p>}
          {met.map(({ a, yours, his }, i) => (
            <div key={a.key} data-met={a.key} className="bal-tile" style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}>
              <b className="type-bar-title flex min-h-10 items-center px-4">{a.called}</b>
              <button type="button" onClick={() => open(a)} aria-label={`${a.called}: you, ${yours.name}; ${f.name}, ${his.name}`} className="relative block h-[132px] w-full">
                <Half n={yours} f={me!} side="l" lit={lit(a, yours.key)} pays={null} />
                <Half n={his} f={f} side="r" lit={lit(a, his.key)} pays={null} />
              </button>
            </div>
          ))}
          {!met.length && <p className="type-body px-4 py-3 text-[#c9d1e0]">Nothing of yours is up against anything of {possessive(f.name)}.</p>}
        </div>
      ) : <div className="h-[520px]"><Hand x={x} films={theirs} who={f} onTap={(k) => go("film", k)} /></div>}
    </main>
  );
}
