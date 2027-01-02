"use client";

// One film, filling the screen: what it is, who's in it, every award it's up for, and whose it is. The rest of whoever's hand it's in goes along the foot.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronRight, Play } from "lucide-react";
import { useApp } from "../app";
import { About, Art, Large } from "../award";
import { listed, winnersOf, type Friend } from "../model";
import { Close, Faces, Press, Thumb } from "../parts";
import { ahead, sized } from "../pictures";
import { More, Playing } from "../sheets";
import { filmsIn, handOf, ownersOf, stands, wonOf, type Film } from "./films";
import { Pieces } from "./parts";

/** The others to go along to, small. */
function Strip({ films, on, onTap }: { films: Film[]; on: string; onTap: (key: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { const el = ref.current?.querySelector<HTMLElement>("[data-on]"); if (el && ref.current) ref.current.scrollTo({ left: el.offsetLeft - 140, behavior: "instant" }); }, [on]);
  return (
    <div ref={ref} className="bal-swipe flex gap-[3px] overflow-x-auto pt-2">
      {films.map((f) => {
        const here = f.key === on;
        return (
          <button key={f.key} type="button" data-on={here || undefined} data-along={f.key} aria-pressed={here} aria-label={f.n.name} onClick={() => onTap(f.key)} className="relative h-[92px] w-[62px] flex-none text-left">
            <span className={`absolute inset-0 transition-transform duration-200 ${here ? "-translate-y-[5px]" : ""}`}>
              <Thumb n={f.n} size="w185" className={`absolute inset-0 ${here ? "" : "opacity-60"}`} />
              {here && <i aria-hidden className="absolute inset-0 shadow-[inset_0_0_0_2.5px_var(--foreground)]" />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Whose it is, in so many words: more than three of them, a number. */
export function whose(who: Friend[]): string {
  if (!who.length) return "Nobody has it";
  if (who.length === 1) return who[0].you ? "It’s yours" : `It’s ${who[0].name}’s`;
  return who.length < 4 ? `${listed(who.map((p) => (p.you ? "You" : p.name)))} have it` : `${who.length} of you have it`;
}

export function FilmPage({ f }: { f: Film }) {
  const { b, go, instead, back } = useApp(), x = filmsIn(b)!, me = b.you, owners = ownersOf(b, x, f.key), yours = !!owners[0]?.you;
  const [dir, setDir] = useState(0), [sheet, setSheet] = useState<"play" | "more" | null>(null);
  const along = handOf(x, yours ? me : owners[0]), list = along.some((y) => y.key === f.key) ? along : [f, ...along], near = list.findIndex((y) => y.key === f.key);
  const to = (key: string) => { if (key === f.key) return; setDir(list.findIndex((y) => y.key === key) > near ? 1 : -1); instead("film", key); };
  useEffect(() => { ahead(list.slice(Math.max(0, near - 1), near + 4).flatMap((y) => [sized(y.n.still, "w780"), sized(y.n.lettering, "w300")])); // eslint-disable-next-line react-hooks/exhaustive-deps -- by which one's open
  }, [f.key]);
  // (Its points are whoever's it is; yours, where you share it.)
  const won = wonOf(x, f, owners[0]), first = f.up[0], up = f.up.length, fav = f.favorite.length, at = b.byKey[f.at.award];
  return (
    <main data-at="film" data-film-page={f.key} className="bal-page relative mx-auto flex max-w-[480px] flex-col overflow-hidden bg-background">
      <div className="bal-fade absolute inset-x-0 bottom-[72px] top-0 overflow-hidden">
        <Large n={f.key} dir={dir}>{(key) => { const y = x.by.get(key); return y && <Art n={y.n} low />; }}</Large>
        <i aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(6,9,14,.72),rgba(6,9,14,.1)_15%,transparent_30%,rgba(6,9,14,.2)_44%,rgba(6,9,14,.82)_62%,var(--background)_82%)] [@media(max-height:700px)]:bg-[linear-gradient(180deg,rgba(6,9,14,.72),rgba(6,9,14,.2)_16%,rgba(6,9,14,.3)_26%,rgba(6,9,14,.76)_44%,var(--background)_74%)]" />
      </div>
      <div className="relative z-10 flex h-[56px] flex-none items-center justify-between pl-1.5 pr-4">
        <Close onClick={() => back("your-ballot")} label="Close" />
        {!!won && <b data-won={won} className="type-num bg-good py-[5px] pl-3.5 pr-3 text-num-lead text-good-foreground [clip-path:polygon(8px_0,100%_0,100%_100%,0_100%)]">+{won}</b>}
      </div>
      <div className="relative z-10 flex min-h-0 flex-1 flex-col justify-end px-4">
        {!won && up > 1 && <span key={`t${f.key}`} className="bal-stamp absolute right-4 top-2 flex [@media(max-height:700px)]:-top-[42px] items-baseline gap-1.5 [text-shadow:0_1px_2px_rgba(0,0,0,.55),0_2px_14px_rgba(0,0,0,.5)]"><span className="type-caption text-row">Up for</span><b className="type-score" style={{ fontSize: 64, lineHeight: 0.82 }}>{up}</b></span>}
        <div key={f.key} className="bal-in">
          <About n={f.n} />
          <div className="mt-4">
            {up > 1 && <Pieces x={x} f={f} who={owners[0]} h={8} className="mb-2" />}
            <p className="type-sub text-[#c9d1e0]">{up === 1 ? <>Up for <b className="font-bold text-foreground">{first?.called}</b>{fav ? ", and the favorite" : ""}</> : fav ? <>The favorite in <b className="font-bold text-foreground">{fav}</b> of them</> : "Not the favorite in any of them"}</p>
          </div>
        </div>
        <div className={`mt-3.5 grid gap-2 ${f.n.play ? "grid-cols-2" : "grid-cols-1"}`}>
          {f.n.play && <Press onClick={() => setSheet("play")} className="backdrop-blur-md"><Play className="size-[18px] fill-current" aria-hidden />Trailer</Press>}
          <Press onClick={() => setSheet("more")} className="backdrop-blur-md">More</Press>
        </div>
      </div>
      <div className="relative z-10 mt-2 h-[104px] flex-none">{list.length > 1 && <Strip films={list} on={f.key} onTap={to} />}</div>
      <div className="relative z-10 flex h-[72px] flex-none items-center gap-3 bg-background px-4 pb-[env(safe-area-inset-bottom,0px)]"><Faces who={owners} size={32} max={4} /><span className="type-row">{whose(owners)}</span></div>
      <Playing n={f.n} open={sheet === "play"} onClose={() => setSheet(null)} />
      {at && <More a={at} n={f.n} as={f.at.nominee} open={sheet === "more"} onOpenChange={(o) => setSheet(o ? "more" : null)} onPlay={() => setSheet("play")} up={<UpFor f={f} onTap={(key) => { setSheet(null); go(b.byKey[key].won ? "winner" : "award", key); }} />} />}
    </main>
  );
}

/** Every award it's up for, on More: who for, and how that stands. */
function UpFor({ f, onTap }: { f: Film; onTap: (award: string) => void }) {
  const { b } = useApp(), x = filmsIn(b)!;
  return (
    <div className="-mx-4">
      {f.up.map((a) => {
        const people = a.nominees.filter((n) => n.kind === "person" && n.films?.includes(f.key)).map((n) => n.name), s = stands(x, a, f), fav = a.nominees.find((n) => n.favorite);
        const how = s === "won" ? "Won it" : s === "lost" ? `${listed(winnersOf(a).map((n) => n.name))} won` : f.favorite.includes(a) ? "The favorite" : fav ? `${fav.name} is the favorite` : "";
        return (
          <button key={a.key} type="button" data-up={a.key} onClick={() => onTap(a.key)} className="nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border px-4 py-2 text-left">
            <span className="min-w-0 flex-1"><b className="type-row block">{a.called}</b><span className="type-small block text-muted-foreground">{!!people.length && <span className="text-[#c9d1e0]">{listed(people)}{how ? ". " : ""}</span>}<span className={s === "won" ? "font-semibold text-good" : ""}>{how}</span></span></span>
            <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
          </button>
        );
      })}
    </div>
  );
}
