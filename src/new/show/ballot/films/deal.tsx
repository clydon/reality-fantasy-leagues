"use client";

// Out of a hat: everything that's up for an award, one button, and they go round: the big ones first and slower, one each, till everybody has as many as everybody else. Nothing to pick and nothing to know.
// It's dealt once, on the server; what happens here is each of you seeing it, once, on your own phone.
import { useEffect, useState } from "react";
import { UserPlus } from "lucide-react";
import { CALLED } from "@/lib/game/awards/ballot.js";
import { Btn } from "../../../ui/parts";
import { useApp } from "../app";
import { listed, type Friend } from "../model";
import { Crowd } from "../paper";
import { Faces, FitLine, Lettering, Press, Thumb, Top } from "../parts";
import { ahead, sized } from "../pictures";
import { filmsIn, handOf, wordsFor, type Film } from "./films";
import { Table } from "./parts";

/** When each round comes, in ms: the first ones are the big ones, and you get to see them. */
const ROUNDS = [250, 1350, 2250, 2950, 3500, 4050, 4600, 5150];
const roundAt = (k: number) => ROUNDS[k] ?? ROUNDS[ROUNDS.length - 1] + (k - ROUNDS.length + 1) * 450;
const calm = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** How long it waits for the posters before it starts without them. */
const PICTURES_MS = 1_400;

/** Everything that's up for anything, edge to edge. */
export const Wall = ({ films, n = 48, className = "" }: { films: Film[]; n?: number; className?: string }) => <div aria-hidden className={`grid grid-cols-6 content-start gap-[2px] ${className}`}>{films.slice(0, n).map((f) => <Thumb key={f.key} n={f.n} size="w185" className="aspect-[2/3] w-full" />)}</div>;

export function Deal({ onSeen }: { onSeen: () => void }) {
  const { b, leave, invite, night } = useApp(), x = filmsIn(b)!, w = wordsFor(x.are), people = b.page.people;
  if (x.dealt) return <Dealing onSeen={onSeen} />;
  const alone = people.length < 2;
  return (
    <main data-at="hat" className="bal-page relative mx-auto flex max-w-[480px] flex-col overflow-hidden bg-background">
      <Wall films={x.all} className="absolute inset-x-0 top-0" />
      <i aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(6,9,14,.82),rgba(6,9,14,.3)_12%,transparent_22%,transparent_32%,rgba(6,9,14,.86)_54%,var(--background)_64%)]" />
      <Top back={b.page.night.name} onBack={leave} />
      <div className="relative mt-auto px-4 pb-[max(20px,env(safe-area-inset-bottom,0px))]">
        <h1 className="type-title"><FitLine sizes={[62, 60, 58, 56, 54, 52, 50]} leading={0.9}>{CALLED.hat}</FitLine></h1>
        <p className="type-body mt-3 max-w-[330px]">{w.line}</p>
        <div className="mt-5 flex min-h-11 items-center gap-3">
          <Faces who={people} max={6} {...(people.length > 4 ? { size: 30, lap: 8 } : { size: 38, lap: 6 })} />
          <span className="type-row min-w-0 flex-1 whitespace-nowrap text-[#c9d1e0]">{alone ? "It takes two" : w.each(x.each)}</span>
          {invite && !alone && <Press onClick={invite} className="flex-none !px-3.5"><UserPlus className="size-5" aria-hidden />Invite</Press>}
        </div>
        <div className="mt-4">
          {!b.you ? <p className="type-body text-[#c9d1e0]">Nothing&rsquo;s been dealt yet.</p>
            : alone ? (invite ? <Press tone="go" className="h-[60px] w-full" onClick={invite}><UserPlus className="size-5" aria-hidden />Invite somebody</Press> : <p className="type-body text-[#c9d1e0]">It&rsquo;s dealt once somebody else is in.</p>)
            : <Btn tone="must" wide className="h-[60px]" data-deal action={night.deal}>Deal</Btn>}
        </div>
        {b.you && !alone && <p className="type-small mt-3 text-center text-[#c9d1e0]">Anybody who comes in later is dealt theirs then.</p>}
      </div>
    </main>
  );
}

/** You in the middle of what's going round: yours are the ones you follow. */
const inLine = (people: Friend[]) => [...people].sort((p, q) => Number(q.you) - Number(p.you) || p.name.localeCompare(q.name));

function Dealing({ onSeen }: { onSeen: () => void }) {
  const { b } = useApp(), x = filmsIn(b)!, w = wordsFor(x.are), me = b.you;
  const people = inLine(b.page.people.filter((p) => x.hands[p.id]?.length)), each = x.each, mine = handOf(x, me);
  const [live, setLive] = useState(false), [round, setRound] = useState(-1), over = round >= each;
  const posters = people.flatMap((p) => handOf(x, p).map((f) => sized(f.n.poster ?? f.n.picture, people.length < 4 ? "w342" : "w185")));
  useEffect(() => {
    let on = true;
    ahead(posters);
    const all = Promise.all([...new Set(posters)].map((src) => new Promise<void>((ok) => { if (!src) return ok(); const i = new Image(); i.onload = i.onerror = () => ok(); i.src = src; })));
    void Promise.race([all, new Promise((ok) => setTimeout(ok, PICTURES_MS))]).then(() => on && setLive(true));
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as it opens: what was dealt doesn't change under it
  }, []);
  useEffect(() => {
    if (!live) return;
    if (calm()) { const t = setTimeout(() => setRound(each), 60); return () => clearTimeout(t); }
    const ts = [...Array.from({ length: each }, (_, k) => setTimeout(() => setRound((r) => Math.max(r, k)), roundAt(k) + 330)), setTimeout(() => setRound(each), roundAt(each - 1) + 900)];
    return () => ts.forEach(clearTimeout);
  }, [live, each]);
  const so = (films: Film[]) => new Set(films.slice(0, over ? each : round + 1).flatMap((f) => f.up.map((a) => a.key))).size;
  const now = !over ? mine[round] : undefined, up = so(mine);
  return (
    <main data-at={over ? "dealt" : "dealing"} className="bal-page relative mx-auto flex max-w-[480px] flex-col overflow-hidden bg-background" onClick={over ? undefined : () => live && setRound(each)}>
      {people.length < 7 ? <div className="flex-none pb-3 pt-5"><Crowd even list={people.map((f) => ({ f, top: so(handOf(x, f)), under: f.name, you: f.you }))} /></div> : <div className="h-4 flex-none" />}
      <div className="min-h-0 flex-1 overflow-y-auto">{live && <Table fit rows={people.map((f) => ({ f, n: so(handOf(x, f)), films: handOf(x, f) }))} slots={each} lit={over} deal={over ? undefined : Array.from({ length: each }, (_, k) => roundAt(k))} />}</div>
      <div className="flex min-h-[148px] flex-none flex-col justify-end px-4 pb-[max(16px,env(safe-area-inset-bottom,0px))] pt-3">
        {over ? (
          <>
            {!!mine.length && <p className="bal-in type-row [text-wrap:balance]">{listed([...mine.slice(0, 2).map((f) => f.n.name), ...(mine.length > 2 ? [`${mine.length - 2} more`] : [])])}<span className="block font-normal text-[#c9d1e0]">Up for {up} of the {b.awards.length} awards</span></p>}
            <Press tone="go" className="mt-3.5 h-[56px] w-full" onClick={onSeen}>{mine.length ? w.see : "Everybody’s"}</Press>
          </>
        ) : now && (
          <div key={now.key} className={`${round < 3 ? "bal-name" : ""} my-auto flex items-center justify-between gap-4`}>
            <Lettering n={now.n} w={230} h={66} left short />
            <span className="flex-none text-right"><span className="type-caption block">Up for</span><b className="type-score block" style={{ fontSize: 44, lineHeight: 0.86 }}>{now.up.length}</b></span>
          </div>
        )}
      </div>
    </main>
  );
}
