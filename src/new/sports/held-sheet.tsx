"use client";

import type { GameQuestions, GameView } from "../data";
import { answerWords } from "../show/questions";

// Your own answers on a game whose result is held from you (the shield, or your own clock behind it: lane 6 part 64's critique: a Prop
// sheet's page was a table of dashes, and what you'd said was a tap away). What each question asked and what you said, nothing right or
// wrong. In the table's place until the score shows.
export function HeldSheet({ d, g }: { d: GameQuestions; g: GameView }) {
  const cast = new Map([...d.cast, ...d.groups].map((c) => [c.id, { ...c, number: g.cast.find((x) => x.id === c.id)?.number ?? null }]));
  return (
    <section data-held-sheet className="mx-4 mt-4 rounded-[8px] bg-card px-3.5 pb-1 pt-3">
      <h2 className="type-head">Your answers</h2>
      <ul className="mt-1.5">
        {d.questions.filter((q) => q.answer !== "ticket" || q.mine != null).map((q) => (
          <li key={q.id} data-held-answer={q.id} className="border-t border-border py-2.5 first:border-t-0">
            <span className="block text-detail text-muted-foreground">{q.ask}</span>
            <b className="mt-0.5 block text-row font-semibold">{answerWords(q, q.mine, cast) || "No answer"}</b>
          </li>
        ))}
      </ul>
      <p className="border-t border-border py-2.5 text-detail text-muted-foreground">How they did, and everyone&rsquo;s, once you show the score.</p>
    </section>
  );
}
