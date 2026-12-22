"use client";

// What pass A recommends: Who's where (2) leads, and What happened's covers (3) follow it (hub-r2-shape.md). The board answers where
// everyone is and what's next in one look; under it what I owe, a friend's last words, and what I can watch now; then the stories,
// newest first, the number with its own show's, and one thing to do with someone. Dev only.
import { SectionHead } from "../../ui/parts";
import { useNow } from "../../ui/bars";
import { usePushedPage } from "../../ui/page";
import { ScoresStrip } from "../../hub/scores-strip";
import { bestStat, lastWord, type HubModel } from "./data";
import { Board, Together, Under } from "./board";
import { StoryCard } from "./stories";
import { Bring, Closed, HowFar, OneNumber, SoFar, SportPresence, Word } from "./parts";

/** `ready`: the shows' own reads are in. The board, what I owe and what I can watch need only the home read, so they never wait: the rest
 *  holds its places, wordless, until it is. */
export function PickDirection({ model, ready = true }: { model: HubModel; ready?: boolean }) {
  const now = useNow(false);
  const guide = usePushedPage("guide", ["day"]);
  const stories = model.shows.filter((s) => s.story).sort((a, b) => (b.story!.at ?? 0) - (a.story!.at ?? 0));
  const closed = model.shows.filter((s) => s.ready && !model.fresh);
  // It ends: three stories and two closed episodes at most, however many shows (each show's own page has the rest).
  const told = stories.slice(0, 3);
  const shut = closed.slice(0, 2);
  const stat = bestStat(model.shows);
  const word = lastWord(model.shows)?.line.id;
  return (
    <div data-lab-direction="pick">
      <h1 className="sr-only">{model.couch?.name ?? "Your shows"}</h1>
      {model.fresh && <HowFar model={model} className="mb-6" />}
      <Board
        model={model}
        now={now}
        onGuide={() => guide.show()}
        under={
          <>
            <Under model={model} now={now} />
            {ready ? <Word model={model} className="mt-4" /> : !model.fresh && <span aria-hidden className="mx-4 mt-4 block h-[52px] rounded-[4px] bg-card" />}
            {/* What I can watch now sits straight under what I owe, never among what happened (the critique's first point). */}
            {shut.length > 0 && (
              <div className="mt-4 flex flex-col gap-2.5 px-4" data-lab-ready={closed.length}>
                {shut.map((c) => (
                  <Closed key={c.seasonId} show={c} />
                ))}
              </div>
            )}
          </>
        }
      />
      {model.home.sports ? <ScoresStrip home={model.home} couch={model.couch} /> : <SportPresence model={model} />}
      {!ready && !model.fresh && (
        <div className="mt-6" aria-busy role="status" aria-label="Loading what happened">
          <SectionHead title="What happened" />
          <span className="block h-[340px] bg-card" />
        </div>
      )}
      {ready && told.length > 0 && (
        <div className="mt-6">
          <SectionHead title="What happened" />
          <div className="flex flex-col gap-9">
            {told.map((s, i) => (
              <div key={s.seasonId} className="contents">
                <StoryCard show={s} lead={!i} number={s === stat} skip={word} />
                {!i && <Together model={model} now={now} />}
              </div>
            ))}
            {stat && !told.includes(stat) && <OneNumber show={stat} className="mx-4 w-[calc(100%-32px)]" />}
          </div>
        </div>
      )}
      <Bring model={model} />
      {ready && <SoFar model={model} />}
    </div>
  );
}
