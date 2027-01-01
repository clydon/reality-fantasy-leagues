"use client";

// The reveal and betting, drawn (docs/design-round/reveal-and-bets-spec.md) on two nights of a real season with made-up people. Dev only, one still page with
// no server and no database: scripts/dev-test/lab-static.js reveal-lab; every picture: scripts/dev-test/reveal-shots.js; moving: scripts/dev-test/reveal-film.js.
//
//   ?at=list|card|guesses|play   &ep=7|8   &g=fantasy|cap|bank|confidence|pool|outlast|sheet|seasonpred|bingo   &who=kim (somebody tapped)
//   &slant (bars with the slanted tops they were first drawn with)   &captain (a fantasy league with one)   &traitors, with g=traitors (one still being played)
//   &season=14 (the survival pool that many episodes in)   &points (counted in points: not decided)
//   &asks=1|2|4 (how many questions the betting pool asked) &allin (you bet the lot)
//   &n=2 (the two of you) &n=12 (a crowd)   &late=kim,rose (who hasn't watched yet: g=fantasy or cap)   &long (long names)   &due (a move is due) &nothing (no next episode yet)
//   ?at=bets|watch|football   &q=0..3   &on=mike   &put=mike:20.20,jelly:50 | mike:all   &also (something on the other questions)
import { Betting, Football, WatchAlong } from "./bet-screens";
import { nightOf } from "./model";
import { PEOPLE, Peopled } from "./people";
import { Slanted } from "./parts";
import { CardPage, End, GuessesPage, ListPage, Reveal } from "./screens";

export type Q = Record<string, string | undefined>;
export const Lab = ({ q }: { q: Q }) => (
  <Peopled ids={PEOPLE.map(([id, name]) => ({ id, name }))}>
    <style>{CSS}</style>
    <Slanted.Provider value={"slant" in q}><main data-lab={q.at ?? "play"} className="mx-auto min-h-dvh w-full bg-background"><Frame q={q} /></main></Slanted.Provider>
  </Peopled>
);
/** The one thing that moves on a card: everybody's stack comes up off the line, yours last. Still for a phone set to less motion. */
const CSS = `
.rv-piece { container-type: size; }
.rv-photo { width: 100%; height: min(100%, 270cqw); }
.rv-big .rv-photo { height: min(100%, 340cqw); }
@container (min-aspect-ratio: 8/5) { .rv-photo { width: min(100%, 150cqh); mask-image: linear-gradient(90deg, #000 60%, transparent); } }
@container (max-aspect-ratio: 10/27) { .rv-piece:not(.rv-big) > .rv-photo { mask-image: linear-gradient(0deg, #000 70%, transparent); } }
@container (max-aspect-ratio: 10/34) { .rv-big > .rv-photo { mask-image: linear-gradient(0deg, #000 70%, transparent); } }
@container (max-height: 58px) { .rv-worth { top: 5px; font-size: 15px; line-height: 1; } .rv-big .rv-worth { font-size: 18px; } .rv-big .rv-tag { font-size: 13px; line-height: 17px; padding-inline: 3px; } }
@container (max-height: 48px) and (max-width: 90px) { .rv-bets .rv-big .rv-worth { font-size: 15px; } }
.rv-tagged .rv-worth { top: auto; right: auto; left: 4px; bottom: 19px; line-height: 1; }
.rv-big.rv-tagged .rv-worth { bottom: 22px; }
@container (max-height: 112px) { .rv-big.rv-tagged .rv-tag { font-size: 16px; line-height: 20px; padding-inline: 4px; } .rv-big.rv-tagged .rv-worth { font-size: 20px; } }
@container (max-height: 80px) { .rv-piece.rv-tagged .rv-tag { font-size: 13px; line-height: 15px; padding-inline: 3px; } .rv-piece.rv-tagged .rv-worth { top: 6px; bottom: auto; left: auto; right: 4px; font-size: 15px; } }
@container (max-height: 80px) and (max-width: 78px) { .rv-piece.rv-tagged .rv-worth { display: none; } }
.rv-weeks .rv-name { left: 7px; }
.rv-weeks .rv-photo { width: 100%; mask-image: none; }
@container (min-aspect-ratio: 8/5) { .rv-weeks .rv-photo { left: auto; right: 0; width: min(100%, 160cqh); mask-image: linear-gradient(270deg, #000 70%, transparent); } }
@container (max-height: 56px) { .rv-weeks .rv-shade { background: linear-gradient(0deg, rgba(5,7,12,.8) 0, rgba(5,7,12,.5) 14px, rgba(5,7,12,0) 26px) !important; } }
.rv-weeks .rv-beside .rv-shade { opacity: 0; }
.rv-weeks .rv-beside .rv-photo { left: 0; right: auto; width: 84px; mask-image: linear-gradient(90deg, #000 60%, transparent); }
.rv-weeks .rv-beside .rv-name { left: 92px; bottom: 50%; transform: translateY(50%); }
@media (max-height: 800px) { .rv-tight .rv-stand { width: 36px !important; height: 36px !important; } .rv-tight .rv-stand-big { width: 46px !important; height: 46px !important; } .rv-tight .rv-unit { display: none; } }
@media (max-height: 690px) { .rv-stand { width: 36px !important; height: 36px !important; } .rv-stand-big { width: 46px !important; height: 46px !important; } .rv-unit { display: none; } .rv-head { font-size: 28px; } }
@keyframes rv-grow { from { clip-path: inset(100% 0 0 0); } to { clip-path: inset(0 0 0 0); } }
@keyframes rv-drop { from { transform: translateY(-40px); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes rv-up { from { transform: translateY(100%); } to { transform: none; } }
@keyframes rv-down { from { transform: none; } to { transform: translateY(100%); } }
.rv-fresh .rv-grow { animation: rv-grow 620ms cubic-bezier(.16,1,.3,1) both; animation-delay: calc(120ms + var(--i, 0) * 45ms); }
.rv-fresh .rv-drop { animation: rv-drop 420ms cubic-bezier(.16,1,.3,1) both; animation-delay: calc(120ms + var(--i, 0) * 45ms); }
.rv-up { animation: rv-up 260ms cubic-bezier(.16,1,.3,1) both; }
.rv-down { animation: rv-down 300ms cubic-bezier(.4,0,.9,.6) both; }
@media (prefers-reduced-motion: reduce) { .rv-fresh .rv-grow, .rv-fresh .rv-drop, .rv-up, .rv-down { animation: none; } }`;

function Frame({ q }: { q: Q }) {
  if (q.at === "bets") return <Betting q={q} />;
  if (q.at === "watch") return <WatchAlong q={q} />;
  if (q.at === "football") return <Football q={q} />;
  const night = nightOf(Number(q.ep ?? 7), { people: Number(q.n ?? 6), long: "long" in q, late: q.late?.split(","), asks: q.asks ? Number(q.asks) : undefined, allIn: "allin" in q, captain: "captain" in q, traitors: "traitors" in q, season: q.season ? Number(q.season) : undefined, points: "points" in q });
  const news = night.cards.filter((c) => c.news);
  const end = <End name="Survivor" watch={"nothing" in q ? null : `Episode ${night.n + 1}`} move={"due" in q ? "Pick somebody new for Brady" : null} />;
  if (q.at === "list") return <ListPage night={night} />;
  if (q.at === "guesses") return <GuessesPage night={night} at={news.length + 1} of={news.length + 1} end={end} />;
  if (q.at === "card") {
    const card = night.cards.find((c) => c.id === q.g)!;
    const i = news.indexOf(card);
    return <CardPage card={card} episode={night.episode} at={i + 1} of={i < 0 ? 0 : news.length + 1} next={i < 0 ? null : (news[i + 1]?.game ?? "Your guesses")} open={q.who ?? null} />;
  }
  return <Reveal night={night} end={end} />;
}
