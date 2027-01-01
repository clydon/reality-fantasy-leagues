"use client";

// You and one friend: how many you agree on, then only where you don't, two picks facing each other. And the whole of theirs.
import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { useApp } from "./app";
import { useBeside, useHere } from "./data";
import { hasIn, nomineeOf, paysFor, possessive, weighed, winnersOf, type Award, type Friend, type Nominee } from "./model";
import { Paper, type Mark } from "./paper";
import { Btn } from "../../ui/parts";
import { Face, FitLine, Lettering, Press, Small, Thumb, Top } from "./parts";
import { Say } from "./say";

/** One half of a split: whose it is, and who they've got. */
export function Half({ n, f, side, lit, pays }: { n: Nominee; f: Friend; side: "l" | "r"; /** it's been given, and this is who got it, or not */ lit: "won" | "lost" | null; /** what it's worth, where that's said */ pays: number | null }) {
  const l = side === "l";
  return (
    <span className={`absolute inset-y-0 block w-[53.5%] overflow-hidden bg-card ${l ? "left-0 [clip-path:polygon(0_0,100%_0,calc(100%_-_28px)_100%,0_100%)]" : "right-0 [clip-path:polygon(28px_0,100%_0,100%_100%,0_100%)]"}`}>
      <Thumb n={n} still={n.kind !== "person"} named={false} className={`absolute inset-0 ${lit === "lost" ? "opacity-35 grayscale" : ""}`} />
      <i aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(6,9,14,.35),rgba(6,9,14,.15)_35%,rgba(6,9,14,.92))]" />
      {lit === "won" && <i aria-hidden className="absolute inset-x-0 top-0 h-[4px] bg-good" />}
      <span className={`absolute bottom-2.5 block ${l ? "left-3 right-9 text-left" : "left-6 right-3 text-right"}`}>
        {n.kind === "work" ? <span className={`flex ${l ? "" : "justify-end"}`}><Lettering n={n} w={134} h={40} left={l} /></span> : <b className="type-caption block"><FitLine two="first" least={14} leading={0.94} className="name-gap" sizes={[22, 20, 18, 16]}>{n.name}</FitLine></b>}
        {(pays !== null || (n.kind === "person" && n.for)) && <span className="type-small mt-1 block font-semibold text-[#dfe5f0]">{pays !== null ? `${pays} ${pays === 1 ? "point" : "points"}` : n.for}</span>}
      </span>
      <Face f={f} size={30} className={`absolute top-2.5 ${l ? "left-3" : "right-3"}`} />
    </span>
  );
}

/** (In a game played with films, where one of yours meets one of theirs: films/friend.tsx.) */
export function FriendPage({ f }: { f: Friend }) {
  const { b, seasonId, leagueId, go, up, shut, couch, hand } = useApp(), { begun } = b.page.night;
  const here = useHere(seasonId, leagueId);
  const beside = useBeside(seasonId, leagueId, f.id);
  const has = (a: Award) => hasIn(b, a, f);
  // (The same and the split: only what each of you picked. Two people who both left one haven't agreed on anything.)
  const both = b.awards.flatMap((a) => { const h = has(a); return a.pick && h && !h.left ? [{ a, theirs: h.key }] : []; });
  const same = both.filter((x) => x.a.pick === x.theirs), split = both.filter((x) => x.a.pick !== x.theirs);
  const [tab, setTab] = useState<"split" | "theirs">(both.length ? "split" : "theirs");
  const [say, setSay] = useState<Award | null>(null);
  const hidden = new Set(beside?.awards.filter((x) => x.is === "hidden").map((x) => x.award));
  const open = (a: Award) => (a.won ? go("winner", a.key) : a.covered ? go("your-ballot") : !shut(a) && go("pick", a.key));
  const told = split.filter((x) => x.a.won), got = told.reduce((t, { a, theirs }) => ({ you: t.you + (a.won!.winners.includes(a.pick!) ? paysFor(a, a.pick!) : 0), them: t.them + (a.won!.winners.includes(theirs) ? paysFor(a, theirs) : 0) }), { you: 0, them: 0 });
  const theirs = Object.fromEntries(b.awards.flatMap((a) => { const h = has(a); return h ? [[a.key, h.key]] : []; })), own = Object.fromEntries(b.awards.flatMap((a) => { const h = has(a); return h && !h.left ? [[a.key, h.key]] : []; }));
  const mark = (a: Award): Mark => (hidden.has(a.key) ? "held" : a.won && theirs[a.key] ? (a.won.winners.includes(theirs[a.key]) ? "right" : "wrong") : "open");
  const lit = (a: Award, key: string) => (a.won ? (a.won.winners.includes(key) ? "won" as const : "lost" as const) : null);
  return (
    <main data-at="friend" className="mx-auto min-h-full max-w-[480px] bg-background pb-10">
      <Top back="Your ballot" onBack={() => up("your-ballot")} />
      <div className="flex items-center gap-4 px-4 pb-4 pt-1">
        <span className="flex flex-none">{b.you && <Face f={b.you} size={64} />}<Face f={f} size={64} style={{ marginLeft: b.you ? -10 : 0 }} /></span>
        <span className="min-w-0 flex-1"><h1 className="type-title"><FitLine two="first" leading={0.9} sizes={[38, 34, 30, 26]}>{b.you ? `You and ${f.name}` : f.name}</FitLine></h1><span className="type-row mt-1.5 block text-[#c9d1e0]">{both.length ? `The same on ${same.length} of ${both.length}` : !f.picked ? `${f.name} hasn’t picked any yet` : !Object.keys(b.mine).length ? "You haven’t picked any yet" : "Nothing you’ve both picked yet"}</span></span>
      </div>
      {/* (Typed in on a phone: whose, and where it's yours, the way back into their picks, or off it again.) */}
      {f.phone && <p className="type-small px-4 pb-3 text-[#c9d1e0]">{f.yours ? `${f.name} is picking on your phone.` : `On ${possessive(f.phone)} phone.`}</p>}
      {f.yours && !begun && <div className="grid grid-cols-2 gap-2 px-4 pb-4"><Press onClick={() => hand(f.id, f.picked ? "your-ballot" : "pick", f.picked ? undefined : b.awards[0].key)}>{f.picked ? "Their picks" : "Hand it over"}</Press><Btn data-take-off action={async () => { await here.drop(f.id); up("your-ballot"); }}>Take {f.name} off</Btn></div>}
      {!!both.length && <div className="flex px-4 pb-3.5" aria-hidden>{both.map(({ a, theirs: t }) => <i key={a.key} className={`mr-[3px] h-[10px] flex-1 -skew-x-[20deg] last:mr-0 ${a.pick === t ? "bg-foreground" : "bg-[#2a3346]"}`} />)}</div>}
      <div className="mx-4 mb-3 grid grid-cols-2 gap-1 rounded-[4px] bg-card p-1">{([["split", "Where you split"], ["theirs", `${f.name}’s ballot`]] as const).map(([k, t]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={`type-button min-h-11 min-w-0 truncate rounded-[3px] px-2 ${tab === k ? "chosen" : "text-muted-foreground"}`}>{t}</button>)}</div>
      {tab === "split" ? (
        <>
          {!!told.length && <p className="type-row px-4 pb-3" data-splits>Where you split, {got.you === got.them ? `you’ve each got ${got.you}` : `you’ve got ${got.you} and ${f.name} ${got.them}`}.</p>}
          <div className="space-y-2.5">
            {split.map(({ a, theirs: t }, i) => (
              <div key={a.key} data-split={a.key} className="bal-tile" style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}>
                <div className="flex min-h-11 items-center justify-between gap-2 pl-4 pr-2"><b className="type-bar-title min-w-0">{a.called}</b>{couch && <button type="button" onClick={() => setSay(a)} aria-label={`Say something about ${a.called}`} className="nd-press type-button flex h-11 flex-none items-center gap-1.5 px-2 text-[#c9d1e0]"><MessageCircle className="size-[18px]" aria-hidden />Say</button>}</div>
                <button type="button" onClick={() => open(a)} aria-label={`${a.called}: you, ${nomineeOf(a, a.pick)?.name}; ${f.name}, ${nomineeOf(a, t)?.name}`} className="relative block h-[148px] w-full">
                  <Half n={nomineeOf(a, a.pick)!} f={b.you!} side="l" lit={lit(a, a.pick!)} pays={weighed(b, a) ? paysFor(a, a.pick!) : null} />
                  <Half n={nomineeOf(a, t)!} f={f} side="r" lit={lit(a, t)} pays={weighed(b, a) ? paysFor(a, t) : null} />
                </button>
              </div>
            ))}
            {!split.length && <p className="type-body px-4 py-3 text-[#c9d1e0]">{both.length ? "Nowhere yet. You’ve picked the same every time." : begun ? "Nothing you both picked." : f.picked ? "Pick some, and this fills up with where you don’t agree." : `When ${f.name}’s picked some, where you don’t agree comes in here.`}</p>}
          </div>
          {!!same.length && (
            <>
              <h2 className="type-section mb-2.5 mt-7 px-4">You agree on these</h2>
              <div className="grid grid-cols-4 gap-[3px]">{same.map(({ a }, i) => <Small key={a.key} a={a} n={nomineeOf(a, a.pick)} i={i} lit={a.won ? (a.won.winners.includes(a.pick!) ? "right" : "wrong") : null} className="h-[132px]" onClick={() => open(a)} />)}</div>
            </>
          )}
        </>
      ) : (
        <>
          {!!hidden.size && <p className="type-small px-4 pb-3 text-[#c9d1e0]">{f.name}&rsquo;s picks are covered till you&rsquo;ve made your own.</p>}
          {begun && f.left > 0 && <p className="type-small px-4 pb-3 text-[#c9d1e0]">{f.name} picked {f.picked}. We guessed the other {f.left}.</p>}
          <div className="h-[600px]"><Paper b={b} has={theirs} own={own} theirs mark={mark} won={winnersOf} onTap={open} /></div>
        </>
      )}
      {say && couch && <Say a={say} n={nomineeOf(say, say.pick)!} onClose={() => setSay(null)} />}
    </main>
  );
}
