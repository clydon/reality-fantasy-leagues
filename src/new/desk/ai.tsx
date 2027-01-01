"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { paths } from "../routes";
import { deskGet } from "./data";
import { agoOf, dateOf, DeskHeader, Section } from "./parts";

// Find › AI use (docs/AI-USAGE.md; release 1.4): what our AI asks cost, for the site admin deciding what an automation per show and
// season should cost. Every dollar is an estimate: the same asks at paid AI prices (src/lib/ai-prices.ts), since today our bot runs on
// flat subscriptions. Two estimates each: on a paid pass (the cheap model a paid automation would run on: what a price would have to
// cover, so it leads) and as asked (on the API of the AI that answered). First the week and the season; then each show's season, so
// far and to its last episode, with the couches that would pay; then, counted for the week or the season, how much research was
// answered without the AI, what the asks were for, who set them off, which couch, and what failed. Server: src/lib/server/desk-ai.ts.
// Impeccable shape and critique, 2026-12-21 (the paid pass leads; every figure labelled; the switch says what it counts and keeps the
// page while it loads; failures in plain words).

type Totals = { usd: number; passUsd: number; asks: number; failed: number; diyAsks: number; diyUsd: number };
type Slice = { key: string; name: string | null; usd: number; asks: number };
type SeasonCost = {
  id: string;
  name: string;
  couches: number;
  usd: number;
  passUsd: number;
  asks: number;
  seasonWideUsd: number;
  episodes: number;
  latest: number | null;
  total: number | null;
  perEpisode: number | null;
  projected: number | null;
  projectedPass: number | null;
};
export interface AiUsage {
  pricesAsOf: string;
  pass: string;
  since: { week: string; season: string };
  period: "week" | "season";
  week: Totals;
  season: Totals;
  seasons: SeasonCost[];
  ladder: { questions: number; asked: number; reused: number; bySource: Record<string, number> };
  byFeature: Slice[];
  byTrigger: Slice[];
  byCouch: Slice[];
  failures: { at: string; feature: string; trigger: string; error: string | null }[];
  any: boolean;
}

/** What each ask was for, in words (a route's name when it isn't one of ours yet). */
const FEATURES: Record<string, string> = {
  quick: "Quick check after an episode",
  full: "Full research",
  schedule: "Next episode's air time",
  tiebreak: "Tie-break",
  rulebook: "Rulebook research",
  trivia: "Trivia questions",
  bingo: "Bingo squares",
  facts: "Episode facts",
  card: "The bot's picks card",
  call: "The bot's calls",
  made: "Made-for games",
  catchup: "Catch-up research",
  "catchup-cast": "Catch-up cast",
  cast: "Cast",
  "ready-cast": "Getting it ready: cast",
  "ready-nominees": "Getting it ready: nominees",
  "ready-chances": "How likely each nominee is",
  "ready-starts": "What time an award show starts",
  "ready-words": "The short words on an award show’s cards",
  "ready-winners": "Who won, the morning after an award show",
  "goes-by": "What the show calls people",
  "air-hour": "What time episodes come out",
  "fun-counts": "What's fun to count on a story",
  recaps: "Episode recaps",
  roster: "Sports roster",
  "make-rules": "Make a game: rules",
  "make-cast": "Make a game: cast",
  "game-words": "Describe your game",
  "game-words-invent": "Describe your game: new moments",
  "rate-moments": "Rating moments",
  "own-moments-check": "A couch's own moments: the check",
  "own-moments": "A couch's own moments",
  "team-words": "A team's game words",
  "suggested-moments": "Suggested moments",
  "results-check": "Check the results",
  "results-check-again": "Check the results again",
  "one-tap-quick": "One tap: who went home",
  "one-tap-full": "One tap: results",
  "show-change": "A change to the show",
  "test-couch": "Test couch",
  "ask-for-me": "Ask ChatGPT for me",
  episode: "Fill in an episode",
  "copy-prompt": "A copied prompt",
};
const TRIGGERS: Record<string, string> = { schedule: "Scheduled runs", person: "Someone asked", admin: "The desk", check: "Our test checks" };

/** What went wrong, in plain words: the bot's own failures read as their cause; anything else as it came, cut short. */
export function causeOf(error: string | null): string {
  if (!error) return "No answer";
  const wait = /No reply after (\d+)\s*s/i.exec(error);
  if (wait) return `No answer within ${Math.round(Number(wait[1]) / 60) || 1} min`;
  if (/not answering|ECONNREFUSED|fetch failed/i.test(error)) return "Our bot wasn't running";
  if (/signed out|log-?in page|no prompt box/i.test(error)) return "ChatGPT was signed out on the bot's computer";
  if (/limit/i.test(error)) return "The AI's usage limit was reached";
  if (/timeout|timed out|aborted/i.test(error)) return "It took too long";
  return error.length > 90 ? `${error.slice(0, 88)}…` : error;
}

/** Dollars as an admin reads them: cents under $10, whole dollars above; a trace under a cent says so. */
export function money(usd: number): string {
  if (usd <= 0) return "$0";
  if (usd < 0.01) return "<$0.01";
  if (usd < 10) return `$${usd.toFixed(2)}`;
  return `$${Math.round(usd).toLocaleString("en-US")}`;
}
const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
// The price table's date is a day, not an instant: read at noon so no time zone moves it.
const dayOf = (day: string) => dateOf(`${day}T12:00:00`);

export function AiPage() {
  const [period, setPeriod] = useState<"week" | "season">("week");
  // The page stays while the switch's count loads: only what the switch counts dims.
  const q = useQuery({
    queryKey: ["new-design", "desk", "ai", period],
    queryFn: () => deskGet<AiUsage>(`/ai?period=${period}`),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
  const d = q.data;
  const counting = q.isPlaceholderData;
  return (
    <div className="pb-16" data-desk-ai>
      <DeskHeader title="AI use" back={{ label: "Find", href: paths.desk("find") }} />
      {q.isError && !d ? (
        <Section>
          <p className="text-body text-muted-foreground">This couldn&apos;t be read just now. Try again in a minute.</p>
        </Section>
      ) : !d ? (
        <Section>
          <div aria-busy className="h-72 animate-pulse rounded-[4px] bg-card" />
        </Section>
      ) : (
        <>
          <Section>
            <div className="grid grid-cols-2 gap-2" data-ai-totals>
              <Tile label="This week" sub="the last 7 days" t={d.week} />
              <Tile label="This season" sub={`since ${dateOf(d.since.season)}`} t={d.season} />
            </div>
            <p className="mt-3 text-detail leading-snug text-muted-foreground" data-ai-note>
              Estimates. Our bot runs on subscriptions, so today these asks cost us nothing extra.
            </p>
            <details className="group mt-1" data-ai-how>
              <summary className="flex min-h-11 cursor-pointer list-none items-center text-detail font-bold underline decoration-input underline-offset-[3px]">How these are estimated</summary>
              <p className="pb-1 text-detail leading-snug text-muted-foreground">
                At paid AI prices on {dayOf(d.pricesAsOf)}. <b className="font-bold text-foreground">On a paid pass</b>: the same asks on {d.pass}, the cheap AI a paid automation would
                run on, where web searches are most of the cost. <b className="font-bold text-foreground">As asked</b>: on the API of the AI that answered (ChatGPT or Claude). Sizes are
                counted as characters ÷ 4 and an ask that searches is taken to search 5 times. A season&apos;s end is its cost so far plus its average episode for each one to come.
              </p>
            </details>
            {d.season.diyAsks > 0 && (
              <p className="mt-2 text-detail leading-snug text-muted-foreground" data-ai-diy>
                People carried {plural(d.season.diyAsks, "question", "questions")} to their own AI this season: about <b className="font-bold text-foreground">{money(d.season.diyUsd)}</b> we
                didn&apos;t spend.
              </p>
            )}
          </Section>

          {!d.any ? (
            <Section>
              <p className="rounded-[4px] bg-card p-4 text-body leading-snug" data-ai-empty>
                Nothing&apos;s been asked since tracking began. Each AI ask shows up here as it happens.
              </p>
            </Section>
          ) : (
            <>
              <Section title="By show" aside="by its last episode">
                {d.seasons.length ? (
                  <div data-ai-seasons>
                    {d.seasons.map((s) => (
                      <SeasonRow key={s.id} s={s} />
                    ))}
                  </div>
                ) : (
                  <p className="text-body-small text-muted-foreground">No show&apos;s season has been asked about since {dateOf(d.since.season)}.</p>
                )}
              </Section>

              <Section className="mt-8">
                <p className="mb-2 text-detail text-muted-foreground" id="ai-counting">
                  Everything below counts
                </p>
                <div className="flex gap-1.5" role="group" aria-labelledby="ai-counting">
                  {(
                    [
                      ["week", "This week"],
                      ["season", "This season"],
                    ] as const
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      data-ai-period={k}
                      aria-pressed={period === k}
                      onClick={() => setPeriod(k)}
                      className={`inline-flex h-11 items-center rounded-[2px] px-3.5 text-row font-semibold transition-colors ${period === k ? "bg-foreground text-background" : "bg-secondary"}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </Section>
              <div aria-busy={counting} className={`transition-opacity ${counting ? "opacity-50" : ""}`} data-ai-counted={d.period}>
                <Ladder l={d.ladder} />
                <Slices title="What for" rows={d.byFeature} name={(r) => FEATURES[r.key] ?? r.key} data="feature" />
                <Slices title="Who asked" rows={d.byTrigger} name={(r) => TRIGGERS[r.key] ?? r.key} data="trigger" />
                <Slices title="Which couch" rows={d.byCouch} name={(r) => r.name ?? "A couch that's gone"} data="couch" empty="No couch's ask in this time." />
                <Section title="Failed" aside={d.failures.length ? undefined : "none"}>
                  {d.failures.length ? (
                    <div data-ai-failures>
                      {d.failures.map((f, i) => (
                        <div key={i} className="border-t border-border py-2.5 first:border-t-0">
                          <b className="block text-row font-semibold leading-snug">{causeOf(f.error)}</b>
                          <small className="mt-0.5 block text-detail leading-snug text-muted-foreground">
                            {FEATURES[f.feature] ?? f.feature} · {TRIGGERS[f.trigger] ?? f.trigger} · {agoOf(f.at)}
                          </small>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-body-small text-muted-foreground">Every ask in this time got an answer.</p>
                  )}
                </Section>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

/** The week's or the season's cost: on a paid pass first (what a price would cover), then as asked, then how many asks. */
function Tile({ label, sub, t }: { label: string; sub: string; t: Totals }) {
  return (
    <div className="rounded-[4px] bg-card px-3.5 py-3" data-ai-tile={label}>
      <small className="type-caption block text-body-small tracking-[0.04em] text-muted-foreground">{label}</small>
      <small className="block text-detail leading-snug text-muted-foreground">{sub}</small>
      <b className="type-num mt-1.5 block text-num-lead leading-none" data-ai-pass>
        {money(t.passUsd)}
      </b>
      <small className="mt-0.5 block text-detail leading-snug text-muted-foreground">on a paid pass</small>
      <small className="mt-1.5 block text-detail leading-snug">
        <span className="type-num text-num-row">{money(t.usd)}</span> <span className="text-muted-foreground">as asked</span>
      </small>
      <small className="mt-0.5 block text-detail leading-snug text-muted-foreground">
        {plural(t.asks, "ask", "asks")}
        {t.failed ? ` · ${t.failed} failed` : ""}
      </small>
    </div>
  );
}

/** A show's season: what a paid pass would cost by its last episode (what an automation's price would cover), how far it's got, then
 *  as asked, and the couches that would pay. */
function SeasonRow({ s }: { s: SeasonCost }) {
  const share = s.projectedPass ? Math.min(1, s.passUsd / s.projectedPass) : null;
  return (
    <div className="border-t border-border py-3 first:border-t-0" data-ai-season={s.name}>
      <div className="flex items-baseline justify-between gap-3">
        <b className="min-w-0 truncate text-row font-semibold">{s.name}</b>
        <span className="type-num flex-none text-num-row">
          {money(s.projectedPass ?? s.passUsd)}
          <span className="text-detail text-muted-foreground"> {s.projectedPass != null ? `by ep ${s.total}` : "so far"}</span>
        </span>
      </div>
      {share != null && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden>
          <div className="h-full rounded-full bg-foreground/70" style={{ width: `${Math.max(2, share * 100)}%` }} />
        </div>
      )}
      <small className="mt-1.5 block text-detail leading-snug text-muted-foreground">
        On a paid pass: {money(s.passUsd)} so far
        {s.total ? ` · ${s.latest ?? 0} of ${s.total} episodes` : s.episodes ? ` · ${plural(s.episodes, "episode", "episodes")}, length not known` : ""}
      </small>
      <small className="mt-0.5 block text-detail leading-snug text-muted-foreground">
        As asked: {money(s.usd)} so far{s.projected != null ? `, ${money(s.projected)} by ep ${s.total}` : ""}
        {s.perEpisode != null ? ` · ${money(s.perEpisode)} an episode` : ""}
      </small>
      <small className="mt-0.5 block text-detail leading-snug text-muted-foreground" data-ai-couches={s.couches}>
        {s.couches ? `${plural(s.couches, "couch plays", "couches play")} it` : "No couch plays it"}
        {s.seasonWideUsd > 0 ? ` · of the cost, ${money(s.seasonWideUsd)} was for the season as a whole (its cast, its rules)` : ""}
      </small>
    </div>
  );
}

/** How much of research was answered without the AI: another couch's answer or an earlier run, or the show's own sources. */
function Ladder({ l }: { l: AiUsage["ladder"] }) {
  if (!l.questions)
    return (
      <Section title="Answered without the AI">
        <p className="text-body-small text-muted-foreground" data-ai-ladder="none">
          No research questions in this time.
        </p>
      </Section>
    );
  const pct = Math.round((l.reused / l.questions) * 100);
  const parts = [l.bySource.stored ? `${l.bySource.stored.toLocaleString("en-US")} by an earlier run or another couch` : null, l.bySource.sources ? `${l.bySource.sources.toLocaleString("en-US")} by the show's own sources` : null].filter(Boolean);
  return (
    <Section title="Answered without the AI">
      <div className="flex items-baseline gap-3" data-ai-ladder={pct}>
        <b className="type-num text-num-lead leading-none">{pct}%</b>
        <span className="text-detail leading-snug text-muted-foreground">
          of {plural(l.questions, "research question", "research questions")}: {l.reused.toLocaleString("en-US")} answered already{parts.length ? ` (${parts.join(", ")})` : ""}, {l.asked.toLocaleString("en-US")} asked of the AI.
        </span>
      </div>
    </Section>
  );
}

function Slices({ title, rows, name, data, empty = "Nothing in this time." }: { title: string; rows: Slice[]; name: (r: Slice) => string; data: string; empty?: string }) {
  const top = Math.max(...rows.map((r) => r.usd), 0);
  return (
    <Section title={title}>
      {rows.length ? (
        <div data-ai-slices={data}>
          {rows.map((r) => (
            <div key={r.key} className="border-t border-border py-2.5 first:border-t-0" data-ai-slice={r.key}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate text-row">{name(r)}</span>
                <span className="type-num flex-none text-num-row">
                  {money(r.usd)}
                  <span className="text-detail text-muted-foreground"> as asked · {plural(r.asks, "ask", "asks")}</span>
                </span>
              </div>
              {top > 0 && (
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-secondary" aria-hidden>
                  <div className="h-full rounded-full bg-foreground/55" style={{ width: `${Math.max(1, (r.usd / top) * 100)}%` }} />
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-body-small text-muted-foreground">{empty}</p>
      )}
    </Section>
  );
}
