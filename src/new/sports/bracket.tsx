"use client";

import { useState } from "react";
import { Check, Eye, EyeOff } from "lucide-react";
import { useEpisodeGames, type QuestionView } from "../data";
import { Face } from "../show/parts";
import { surname } from "@/lib/sports/matchup-game";
import { championLine, pointsLine, roundName, roundShort } from "@/lib/sports/bracket-words";
import { showScore } from "./scores";

// Lane 6 part 24 (S8, the catalog's `bracket`; decisions.md 'Lane 6 (sports), part 24'): a bracket game's card on its page, under
// the plate's glance ("Zverev alive · 41 of 56 right"):
//   C  your champion: their face and where they stand, their path in words ("Still in · into the quarterfinals", "Out in the
//      round of 32 to Mensik"; a row of round chips read as the switcher below it twice: the critique)
//   E  this round, the switcher's first choice: its matches as listed, the winner set bold, your pick in each ticked or struck
//   F  every round through the switcher; a draw is listed by time, not by its positions, so a round's pairs are what's been listed
//      and your picks not in one are "Still to play" (struck once they're out)
// Held by the spoiler shield (your mark short of the event): your champion's face only (your own pick spoils nothing) and Show the
// score, the page's one move. Before the lock the question's own picker is the card (answer-controls.tsx Bracket).

type Bracket = NonNullable<QuestionView["bracket"]>;

export function BracketCard({ q, seasonId, episode, league, onShown }: { q: QuestionView; seasonId: string; episode: number | null; league: string; onShown?: () => void }) {
  const b = q.bracket;
  if (!b) return null;
  return b.held || !b.standing ? <HeldCard b={b} seasonId={seasonId} episode={episode} league={league} onShown={onShown} /> : <Standing b={b} />;
}

function HeldCard({ b, seasonId, episode, league, onShown }: { b: Bracket; seasonId: string; episode: number | null; league: string; onShown?: () => void }) {
  const ev = useEpisodeGames(seasonId, episode).data?.games.find((x) => x.league === league) ?? null;
  const [busy, setBusy] = useState(false);
  return (
    <section data-bracket="held" className="relative mx-4 mt-4 rounded-[4px] bg-card p-3.5">
      <div className="flex items-center gap-3">
        {b.champion && <Face src={b.champion.photo} name={b.champion.name} className="size-14 flex-none rounded-[3px] text-lg" />}
        <div className="min-w-0">
          <p className="type-label text-muted-foreground">Your champion</p>
          <b className="text-row block truncate font-semibold">{b.champion ? surname(b.champion.name) : "Not picked"}</b>
          <p className="text-detail inline-flex items-center gap-1.5 text-muted-foreground">
            <EyeOff className="size-4" aria-hidden />
            Results hidden
          </p>
        </div>
      </div>
      {ev && (
        <button
          type="button"
          data-show-score={ev.event}
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void showScore(ev.event, ev.league).finally(() => {
              setBusy(false);
              onShown?.();
            });
          }}
          className="nd-press text-row mt-3 flex h-[52px] w-full items-center justify-center gap-2 rounded-[3px] bg-primary font-semibold text-primary-foreground disabled:opacity-60"
        >
          <Eye className="size-5" aria-hidden />
          Show the score
        </button>
      )}
    </section>
  );
}

function Standing({ b }: { b: Bracket }) {
  const s = b.standing!;
  const [k, setK] = useState(s.now);
  const name = (id: string) => b.faces[id]?.name ?? "Someone";
  const champ = b.champion;
  const round = s.rounds.find((r) => r.k === k) ?? s.rounds[0];
  const right = round.picks.filter((p) => p.state === "right").length;
  const decided = round.picks.filter((p) => p.state !== "open").length;
  return (
    <section data-bracket="standing" className="relative mx-4 mt-4 rounded-[4px] bg-card">
      {champ && (
        <div data-bracket-champion className="p-3.5">
          <div className="flex items-center gap-3">
            <Face src={champ.photo} name={champ.name} out={!!s.championOut} className="size-14 flex-none rounded-[3px] text-lg" />
            <div className="min-w-0">
              <p className="type-label text-muted-foreground">Your champion</p>
              <b className={`text-row block truncate font-semibold ${s.championOut ? "text-muted-foreground line-through" : ""}`}>{surname(champ.name)}</b>
              <p className={`text-detail ${s.championOut ? "text-muted-foreground" : "text-good"}`}>{championLine(s, champ.id, name)}</p>
            </div>
          </div>
        </div>
      )}
      <div className="border-t border-border px-3.5 pb-3.5 pt-3">
        <div role="tablist" aria-label="Rounds" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
          {s.rounds.map((r) => (
            <button
              key={r.k}
              type="button"
              role="tab"
              aria-selected={r.k === k}
              data-bracket-round={r.k}
              onClick={() => setK(r.k)}
              className={`nd-press type-num h-9 flex-none rounded-[3px] px-2.5 text-detail font-bold ${r.k === k ? "bg-secondary text-foreground" : "text-muted-foreground"}`}
            >
              {roundShort(r.k)}
            </button>
          ))}
        </div>
        <p className="mt-2 flex items-baseline justify-between gap-2">
          <b className="text-row font-semibold">{roundName(round.k)}</b>
          <span className="text-detail text-muted-foreground">
            {decided ? `${right} of ${decided} right · ` : ""}
            {round.worth} {round.worth === 1 ? "point" : "points"} a pick
          </span>
        </p>
        {round.matches.length > 0 && (
          <ul data-bracket-matches className="mt-1.5">
            {round.matches.map((m) => (
              <li key={`${m.a}-${m.b}`} className="flex min-h-11 items-center gap-2 border-b border-border last:border-b-0">
                <Side id={m.a} m={m} name={name} />
                <span className="text-detail flex-none text-muted-foreground">v</span>
                <Side id={m.b} m={m} name={name} end />
              </li>
            ))}
          </ul>
        )}
        {round.still.length > 0 && (
          <div data-bracket-still className="mt-3">
            <p className="type-label text-muted-foreground">{round.matches.length ? "Your other picks" : "Your picks"}</p>
            <p className="text-body mt-1 leading-snug">
              {round.still.map((p, i) => (
                <span key={p.id}>
                  {i > 0 && <span className="text-muted-foreground">, </span>}
                  <span className={p.state === "out" ? "text-muted-foreground line-through" : ""}>{surname(name(p.id))}</span>
                </span>
              ))}
            </p>
          </div>
        )}
        <p className="text-detail mt-3 text-muted-foreground">{pointsLine(s)}</p>
      </div>
    </section>
  );
}

/** One side of a listed match: the winner bold, the loser faded; yours marked (a tick once they've won it, struck once they've lost). */
function Side({ id, m, name, end }: { id: string; m: { winner: string | null; mine: string | null }; name: (id: string) => string; end?: boolean }) {
  const mine = m.mine === id;
  const won = m.winner === id;
  const lost = !!m.winner && !won;
  return (
    <span className={`flex min-w-0 flex-1 items-center gap-1 ${end ? "justify-end text-right" : ""}`}>
      {mine && won && !end && <Check className="size-4 flex-none text-good" strokeWidth={3} aria-label="Your pick, right" />}
      <span className={`text-body truncate ${won ? "font-semibold" : lost ? "text-muted-foreground" : ""} ${mine ? (lost ? "line-through" : "underline decoration-foreground decoration-2 underline-offset-4") : ""}`}>
        {surname(name(id))}
      </span>
      {mine && won && end && <Check className="size-4 flex-none text-good" strokeWidth={3} aria-label="Your pick, right" />}
    </span>
  );
}
