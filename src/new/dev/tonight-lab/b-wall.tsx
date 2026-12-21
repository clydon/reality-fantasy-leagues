"use client";

// Direction B, "The tribe wall" (the Impeccable-only Tonight pass: the Cast Board structure, raised by the gate board's discipline: what
// changed stays lit until you've seen it). The show's overview IS its people: everyone still in as a wall of photos under their tribe,
// the last episode's news written on the faces it touched (immunity, reward, and who left, lit at the head of the line of the gone),
// the gone in the order they went. The season over, the wall becomes the final order, the winner first.
import { ChevronRight } from "lucide-react";
import { useNow } from "../../ui/bars";
import type { ShowData } from "../../screens/show-space";
import { countdown, first, nth, tribesOf, whereWords, winnersOf, type Lab, type LabCast } from "../../show/tonight/data";
import { RecapPager } from "./recap-pager";
import { ArtField, CouchLine, Due, FinalsLine, GlassBar, Head, MarkDoor, Name, Photo, Tag, WatchRow } from "../../show/tonight/parts";

export function WallDirection({ show, lab, open }: { show: ShowData; lab: Lab; open: (name: string) => void }) {
  const seasonId = show.header!.seasonId;
  const now = useNow(true);
  const night = lab.next?.at ? countdown(lab.next.at, now) : null;
  const last = lab.last;
  // The last episode's news, by castaway: what to write on their face.
  const news = new Map<string, { label: string; tone: "good" | "quiet" | "live" }[]>();
  for (const w of winnersOf(last)) for (const f of w.faces) news.set(f.name, [...(news.get(f.name) ?? []), { label: w.label === "Immunity" ? "Immune" : w.label, tone: w.label === "Immunity" ? "good" : "quiet" }]);
  const lastOut = new Set((last?.out ?? []).map((c) => c.name));
  const complete = lab.stage === "complete";
  const where = whereWords(lab, now);
  const anyGone = lab.cast.some((c) => c.left);
  const line = complete ? `Final · ${lab.cast.length} ${show.words.people.toLowerCase()}` : anyGone ? `${lab.stillIn.length} still in` : `${lab.stillIn.length} ${show.words.people.toLowerCase()}`;
  return (
    <>
      <ArtField show={show} className="min-h-[196px] pb-4">
        <GlassBar />
        <div className="px-4 pt-8">
          <h1 className="type-title">{lab.show.name}</h1>
          <p className="mt-1.5 type-row text-white/85">
            Season {lab.show.season} · {line}
          </p>
          {/* The first answer: where you are, then what's next and when (the user, 2026-12-21). */}
          <MarkDoor show={show} className="mt-3 font-bold text-white">
            {where.watched}
          </MarkDoor>
          {where.next && (
            <p className="type-row text-white/85">
              {where.next}
              {where.when ? ` · ${where.when}` : ""}
            </p>
          )}
        </div>
      </ArtField>
      <CouchLine show={show} lab={lab} className="pt-1" />
      <div className="mt-1">
        <Due show={show} />
      </div>
      {lab.next && !complete && (
        <div className="px-4">
          <WatchRow n={lab.next.n} sub={night ? `Opens at ${night.small} · the couch's reactions in step with yours` : "Opens at airtime"} />
        </div>
      )}
      {last && (
        <section className="mt-6">
          <Head className="px-4" aside={lab.seen.length > 1 ? `${lab.seen.length} episodes · swipe back` : undefined}>
            Last time
          </Head>
          <RecapPager lab={lab} open={open} className="mt-3" />
        </section>
      )}
      {complete ? <FinalOrder lab={lab} open={open} seasonId={seasonId} /> : <Wall lab={lab} news={news} open={open} people={show.words.people} />}
      {!complete && <Gone lab={lab} lastOut={lastOut} open={open} />}
      {last && !complete && <Scorers lab={lab} />}
    </>
  );
}

/** Everyone still in, under their tribe: a tribe's colour as the rule over its row and the edge along each photo's foot. */
function Wall({ lab, news, open, people }: { lab: Lab; news: Map<string, { label: string; tone: "good" | "quiet" | "live" }[]>; open: (name: string) => void; people: string }) {
  const tribes = tribesOf(lab.stillIn);
  // A show with no groups (a crew) is one wall with no rule over it; a season nobody's left yet says who's on it, not who's left.
  const grouped = tribes.some((t) => t.name !== "—");
  const anyGone = lab.cast.some((c) => c.left);
  return (
    <section className="mt-7 px-4" data-wall>
      <Head aside={lab.last ? `After Episode ${lab.last.number}` : undefined}>{anyGone ? `${lab.stillIn.length} left` : `The ${people.toLowerCase()}`}</Head>
      <div className="mt-3 flex flex-col gap-4">
        {tribes.map((t) => (
          <div key={t.name}>
            <div className={grouped ? "flex items-center gap-2" : "hidden"}>
              <i aria-hidden className="h-[3px] w-5 rounded-[1px]" style={{ background: t.colour ?? "var(--edge)" }} />
              <b className="type-caption text-row tracking-[0.06em]">{t.name}</b>
              <span className="type-small text-muted-foreground">{t.people.length}</span>
            </div>
            <div className="mt-2 grid grid-cols-5 gap-x-2 gap-y-2.5">
              {t.people.map((c) => {
                const marks = news.get(c.name) ?? [];
                return (
                  <button key={c.id} type="button" onClick={() => open(c.name)} className="nd-press min-w-0 text-left">
                    <Photo
                      c={c}
                      className={`aspect-square w-full ${marks.some((m) => m.tone === "good") ? "shadow-[0_0_0_2px_var(--good)]" : ""}`}
                      mark={marks[0] && <Tag tone={marks[0].tone} className="absolute left-0 top-0">{marks[0].label}</Tag>}
                    />
                    <Name c={c} className="mt-1" />
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/** The gone, the latest first: the last episode's lit (a red tag and full colour) until you've seen the next, the rest greyed. */
function Gone({ lab, lastOut, open }: { lab: Lab; lastOut: Set<string>; open: (name: string) => void }) {
  const gone = lab.cast.filter((c) => c.left).sort((a, b) => (b.out ?? 0) - (a.out ?? 0) || (b.place ?? 0) - (a.place ?? 0));
  if (!gone.length) return null;
  const [lit, rest] = [gone.filter((c) => lastOut.has(c.name)), gone.filter((c) => !lastOut.has(c.name))];
  return (
    <section className="mt-7 px-4">
      <Head aside={`${gone.length} gone`}>Gone</Head>
      {lit.map((c) => (
        <button key={c.id} type="button" onClick={() => open(c.name)} className="nd-press mt-3 flex w-full items-center gap-3 rounded-[3px] bg-plate p-2 pr-3 text-left shadow-plate">
          <Photo c={c} size={56} />
          <span className="min-w-0 flex-1">
            <Tag tone="live">Out · Episode {c.out}</Tag>
            <b className="type-caption mt-1 block text-headline-card leading-none">{c.name}</b>
            <small className="block type-small text-plate-muted">{c.place ? `Finished ${nth(c.place)}` : ""}{c.tribe ? ` · ${c.tribe.name}` : ""}</small>
          </span>
          <ChevronRight className="size-4 flex-none text-plate-muted" aria-hidden />
        </button>
      ))}
      <div className="mt-3 grid grid-cols-5 gap-2">
        {rest.map((c) => (
          <button key={c.id} type="button" onClick={() => open(c.name)} className="nd-press min-w-0 text-left">
            <Photo c={c} gone className="aspect-square w-full" />
            <span className="mt-0.5 block truncate text-badge font-semibold text-muted-foreground">{first(c.name)}</span>
            <span className="block type-num text-badge text-muted-foreground">Ep {c.out}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** The episode's best scorers, as a ranked bar (one scale, the leader's bar full). */
function Scorers({ lab }: { lab: Lab }) {
  const s = lab.last?.scorers ?? [];
  if (!s.length) return null;
  const top = Math.max(...s.map((x) => x.points), 1);
  return (
    <section className="mt-7 px-4">
      <Head aside={`Episode ${lab.last!.number}`}>Best on the night</Head>
      <ol className="mt-3 overflow-hidden rounded-[4px] bg-card [&>*+*]:border-t [&>*+*]:border-border">
        {s.slice(0, 4).map((x) => (
          <li key={x.name} className="flex min-h-12 items-center gap-3 px-3 py-1.5">
            <Photo c={{ name: x.name, photo: x.photo, tribe: null }} size={32} />
            <span className="w-24 flex-none truncate type-row">{first(x.name)}</span>
            <span className="relative h-2 flex-1 overflow-hidden rounded-[1px] bg-secondary">
              <i className="absolute inset-y-0 left-0 bg-foreground/70" style={{ width: `${(x.points / top) * 100}%` }} />
            </span>
            <span className="w-9 flex-none text-right type-num text-num-row">{x.points}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** The season over: the final order, the winner first and large, the finalists, then everyone else by where they finished. */
function FinalOrder({ lab, open, seasonId }: { lab: Lab; open: (name: string) => void; seasonId: string }) {
  const order = lab.cast.slice().sort((a, b) => (a.place ?? 99) - (b.place ?? 99));
  const [w, ...rest] = order;
  // The two the jury didn't pick (Survivor's final three; a show of another shape names its own: place 2 and 3 here).
  const finalists = rest.filter((c) => c.place != null && c.place <= 3);
  const others = rest.filter((c) => !(c.place != null && c.place <= 3));
  const tile = (c: LabCast) => (
    <button key={c.id} type="button" onClick={() => open(c.name)} className="nd-press min-w-0 text-left">
      <Photo c={c} gone className="aspect-square w-full" />
      <span className="mt-0.5 block truncate text-badge font-semibold text-muted-foreground">{first(c.name)}</span>
      <span className="block type-num text-badge text-muted-foreground">{c.place ? nth(c.place) : ""}</span>
    </button>
  );
  return (
    <section className="mt-6 px-4" data-final-order>
      <Head aside={`${lab.cast.length} castaways`}>The final order</Head>
      {w && (
        <button type="button" onClick={() => open(w.name)} className="nd-press mt-3 grid w-full grid-cols-[132px_1fr] items-stretch overflow-hidden rounded-[3px] bg-plate text-left shadow-plate">
          <Photo c={w} className="h-[156px] w-full" />
          <span className="flex flex-col justify-end gap-1.5 p-3.5">
            <Tag tone="good" className="self-start">
              Sole Survivor
            </Tag>
            <b className="type-caption text-headline-card leading-[.95]">{w.name}</b>
            <small className="type-small text-plate-muted">Outlasted {lab.cast.length - 1}</small>
          </span>
        </button>
      )}
      {finalists.length > 0 && (
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          {finalists.map((c) => (
            <button key={c.id} type="button" onClick={() => open(c.name)} className="nd-press flex items-center gap-2.5 rounded-[3px] bg-card p-2 text-left">
              <Photo c={c} size={48} />
              <span className="min-w-0">
                <b className="block type-row leading-tight">{c.name}</b>
                <small className="block type-small text-muted-foreground">{c.place ? `${nth(c.place)} · finalist` : "Finalist"}</small>
              </span>
            </button>
          ))}
        </div>
      )}
      <div className="mt-3 grid grid-cols-5 gap-2">{others.map(tile)}</div>
      <div className="mt-6">
        <FinalsLine lab={lab} seasonId={seasonId} />
      </div>
    </section>
  );
}
