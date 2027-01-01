"use client";

// The reveal and betting, drawn (docs/design-round/reveal-and-bets-spec.md) on two nights of a real season with made-up people. Dev only, one still page with
// no server and no database: scripts/dev-test/lab-static.js reveal-lab; every picture: scripts/dev-test/reveal-shots.js; moving: scripts/dev-test/reveal-film.js.
//
//   ?at=list|card|guesses|play   &ep=7|8   &g=fantasy|cap|bank|confidence|pool|outlast|sheet|seasonpred|bingo   &who=kim (somebody tapped)
//   &slant (bars with the slanted tops they were first drawn with)   &captain (a fantasy league with one)   &traitors, with g=traitors (one still being played)
//   &season=14 (the survival pool that many episodes in)   &points (counted in points: not decided)
//   &asks=1|2|4 (how many questions the betting pool asked) &allin (you bet the lot)
//   &n=2 (the two of you) &n=12 (a crowd)   &late=kim,rose (who hasn't watched yet: g=fantasy or cap)   &long (long names)   &due (a move is due) &nothing (no next episode yet)
//   ?at=kind&g=<any of Start a game's>&n=4   ?at=kinds&n=4   (every kind of game's own card, from the engine: scripts/dev-test/reveal-kinds.js)
//   ?at=bets|watch|football   &q=0..3   &on=mike   &put=mike:20.20,jelly:50 | mike:all   &also (something on the other questions)
import { useEffect, useState, type ReactNode } from "react";
import { cardOf, nightOf as nightFrom } from "@/lib/game/reveal-cards";
import type { RevealFacts } from "@/lib/game/reveal-facts";
import { Betting, Football, WatchAlong } from "./bet-screens";
import { nightOf } from "./model";
import { PEOPLE, Peopled } from "./people";
import { Slanted } from "../../show/night/picture";
import { CSS } from "../../show/night/styles";
import { CardPage, GuessesPage, ListPage } from "../../show/night/pages";
import { End, Reveal } from "./screens";

export type Q = Record<string, string | undefined>;
export const Lab = ({ q }: { q: Q }) => (
  <Peopled ids={PEOPLE.map(([id, name]) => ({ id, name }))}>
    <style>{CSS}</style>
    <Slanted.Provider value={"slant" in q}><main data-lab={q.at ?? "play"} className="mx-auto min-h-dvh w-full bg-background"><Frame q={q} /></main></Slanted.Provider>
  </Peopled>
);
const Full = ({ children }: { children: ReactNode }) => <div className="h-dvh">{children}</div>;
function Frame({ q }: { q: Q }) {
  if (q.at === "bets") return <Betting q={q} />;
  if (q.at === "watch") return <WatchAlong q={q} />;
  if (q.at === "football") return <Football q={q} />;
  if (q.at === "kind" || q.at === "kinds") return <Kind q={q} />;
  const night = nightOf(Number(q.ep ?? 7), { people: Number(q.n ?? 6), long: "long" in q, late: q.late?.split(","), asks: q.asks ? Number(q.asks) : undefined, allIn: "allin" in q, captain: "captain" in q, traitors: "traitors" in q, season: q.season ? Number(q.season) : undefined, points: "points" in q });
  const news = night.cards.filter((c) => c.news);
  const end = <End name="Survivor" watch={"nothing" in q ? null : `Episode ${night.n + 1}`} move={"due" in q ? "Pick somebody new for Brady" : null} />;
  if (q.at === "list") return <Full><ListPage night={night} /></Full>;
  if (q.at === "guesses") return <Full><GuessesPage night={night} at={news.length + 1} of={news.length + 1} end={end} /></Full>;
  if (q.at === "card") {
    const card = night.cards.find((c) => c.id === q.g)!;
    const i = news.indexOf(card);
    return <Full><CardPage card={card} episode={night.episode} at={i + 1} of={i < 0 ? 0 : news.length + 1} next={i < 0 ? null : (news[i + 1]?.game ?? "Your guesses")} open={q.who ?? null} /></Full>;
  }
  return <Reveal night={night} end={end} />;
}
/** Any kind of game's card, from a night the engine played (kinds-<n>.json, or `file`, beside the page); `at=kinds`: the list of them, or its guesses. */
function Kind({ q }: { q: Q }) {
  const [kept, setKept] = useState<{ facts: (RevealFacts & { base: string })[]; calls?: NonNullable<Parameters<typeof nightFrom>[1]["calls"]> } | null>(null);
  const file = q.file ?? `kinds-${q.n ?? 4}${q.late ? "-late" : ""}.json`;
  useEffect(() => void fetch(file).then((r) => r.json()).then(setKept), [file]);
  if (!kept) return null;
  const all = kept.facts;
  const episode = (n: number) => `Episode ${n}`;
  if (q.at === "kinds") {
    const night = nightFrom(all.filter((f) => !q.g || q.g.split(",").includes(f.base)), { n: all[0].episode, episode: episode(all[0].episode), calls: kept.calls });
    return <Full><div className="h-full" data-ready>{q.page === "guesses" ? <GuessesPage night={night} end={null} at={1} of={1} /> : <ListPage night={night} />}</div></Full>;
  }
  const f = all.find((x) => x.base === q.g);
  return f ? <Full><div className="h-full" data-ready><CardPage card={cardOf(f, { episode: episode(f.episode) })} episode={episode(f.episode)} at={1} of={2} next="Your guesses" open={q.who ?? null} /></div></Full> : <p data-ready>No card</p>;
}
