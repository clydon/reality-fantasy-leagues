"use client";

// Picking, in a lobby you're in (docs/PLAN-lobbies.md): three of them, the one who goes home, or an answer to each question; then Start, pressed as your television starts, which is the last moment they can change.
// What's picked is kept as it's whole, so the way back is the list, and another game on the same episode before you start. What there is to go by (lib/server/lobby-form.ts) is the same for everybody at the table and
// stops at the episode before: a line under each face, and for whoever loves the numbers the app's own table of the cast, whose rows pick them as the faces do.
import { epName } from "@/lib/game/show-words";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import type { LobbyPicks } from "@/lib/game/lobby-score";
import { lobbyPaths, seasonLine, type LobbyForm } from "@/lib/lobbies";
import { step } from "@/lib/step";
import type { LobbyRead } from "@/lib/server/show-lobbies";
import { goTo } from "../nav";
import { Face as Photo } from "../show/parts";
import { firstSort, StatsTableView, TableChips, TwoWay, type TableSort } from "../stats/stats-table";
import type { AsOf } from "../face/as-of-face";
import { Peek } from "../face/peek";
import { FitName } from "../ui/fit-line";
import { toast } from "../ui/toast";
import { LobbyTop, Yellow, type LobbyMe } from "./parts";
import { useAct, type No } from "./read";
import { ScoringAsk, WhatScores } from "./scoring";
import { useEpisodeSaid, useWhen } from "./when";

type Ask = LobbyRead["asks"][number];
const whole = (l: LobbyRead, p: LobbyPicks | null) => (l.pick ? (p?.people?.length ?? 0) === l.pick : !!l.asks.length && l.asks.every((q) => !!p?.answers?.[q.id]));
const same = (a: LobbyPicks | null, b: LobbyPicks | null) => JSON.stringify([a?.people ?? [], a?.answers ?? {}]) === JSON.stringify([b?.people ?? [], b?.answers ?? {}]);
/** The title, over what there is to pick. */
const TITLE: Record<string, string> = { few: "Pick any three", pot: "Who goes home?", see: "What happens next?" };

export function Picking({ l, form, me, up }: { l: LobbyRead; form: LobbyForm | null; me: LobbyMe; up: string }) {
  const router = useRouter();
  const act = useAct(l.id);
  const [on, setOn] = useState<LobbyPicks>(() => ({ people: l.you.picks?.people ?? [], answers: l.you.picks?.answers ?? {} }));
  const [side, setSide] = useState<"faces" | "stats">("faces");
  const [going, setGoing] = useState(false);
  const ready = whole(l, on);
  const left = l.pick ? l.pick - (on.people?.length ?? 0) : l.asks.filter((q) => !on.answers?.[q.id]).length;
  const tonight = l.episode.state === "next";
  const when = useWhen(tonight ? l.episode.airAt : null);

  // Kept as soon as they're whole, one ask at a time and the last of them the one that stands.
  const saved = useRef<LobbyPicks | null>(whole(l, l.you.picks) ? l.you.picks : null);
  const line = useRef<Promise<unknown>>(Promise.resolve());
  const gone = useRef(false);
  const keep = (picks: LobbyPicks) => {
    if (gone.current || !whole(l, picks) || same(picks, saved.current)) return line.current;
    saved.current = picks;
    const sent = line.current.catch(() => {}).then(() => act({ do: "pick", picks: l.pick ? { people: picks.people } : { answers: picks.answers } }));
    if (!l.private) void sent.then(() => step("lobby.pick", l.season.id), () => {});
    line.current = sent;
    sent.catch(() => (saved.current = null));
    return sent;
  };
  const keepRef = useRef(keep);
  useEffect(() => {
    keepRef.current = keep;
  });
  useEffect(() => {
    const t = setTimeout(() => void keepRef.current(on).catch((e: No) => toast(e.message, { quiet: true })), 400);
    return () => clearTimeout(t);
  }, [on]);

  const start = async () => {
    if (going || !ready) return;
    setGoing(true);
    try {
      await keepRef.current(on);
      if (!tonight) await act({ do: "start" });
      goTo(router, lobbyPaths.watch(l.season.id, l.episode.n, l.id, { go: !tonight }));
    } catch (e) {
      setGoing(false);
      toast((e as Error).message, { quiet: true });
    }
  };
  // Out of a public one, before they've started: their seat's somebody else's to have, and Join is where it was. In this page's place, so Back isn't to a lobby they've left.
  const client = useQueryClient();
  const leave = async () => {
    if (going) return;
    setGoing(true);
    gone.current = true;
    try {
      // (A pick on its way gets there first, or it'd be told it isn't theirs.)
      await line.current.catch(() => {});
      await act({ do: "leave" });
      void client.invalidateQueries({ queryKey: ["lobbies"], refetchType: "none" });
      goTo(router, up, true);
      toast("You’ve left it");
    } catch (e) {
      gone.current = false;
      setGoing(false);
      toast((e as Error).message, { quiet: true });
    }
  };
  const person = (id: string) =>
    setOn((x) => {
      const has = x.people ?? [];
      if (has.includes(id)) return { ...x, people: has.filter((y) => y !== id) };
      // One to pick: another's tap is the change of mind.
      return { ...x, people: l.pick === 1 ? [id] : has.length < l.pick ? [...has, id] : has };
    });
  // By their names and nothing else: any other order would say something of them.
  const people = useMemo(() => [...l.people].sort((a, b) => a.name.localeCompare(b.name)), [l.people]);
  const episodeSaid = useEpisodeSaid();
  // (Somebody's card says nothing of the episode they're picking on, whatever they've seen.)
  const before = useMemo<AsOf>(() => ({ episode: l.episode.n, words: { episode: l.season.words.episode, ep: "Ep" } }), [l.episode.n, l.season.words.episode]);
  /** What's said under somebody's name, if there's anything to say. */
  const under = (id: string): string | null => {
    if (form?.average) return form.average[id] != null ? `${form.average[id]} an ep` : null;
    if (form?.against) return ((n) => (n ? `${n} ${n === 1 ? "vote" : "votes"}` : "No votes"))(form.against[id] ?? 0);
    return null;
  };

  return (
    <main data-picking={l.kind} className="relative flex min-h-[100svh] flex-col">
      <LobbyTop up={up} me={me} right={<span data-picked className="type-num leading-none" style={{ fontSize: 24 }}>{`${(l.pick || l.asks.length) - left} of ${l.pick || l.asks.length}`}</span>} />
      <div className="flex items-center gap-2.5 px-4">
        <h1 className="type-title !leading-[.9]" style={{ fontSize: 42 }}>
          {TITLE[l.kind] ?? l.name}
        </h1>
        {form?.scoring && <ScoringAsk of={form.scoring} />}
      </div>
      <p className="mt-1.5 px-4 text-body-small font-semibold text-foreground/85">
        {`${seasonLine(l.season)}, ${episodeSaid(l.season.words.episode, l.episode)}`}
        {(form?.average || form?.against) && <span className="block font-medium text-foreground/75">{form.average ? "Fantasy points an episode so far" : "Votes against them so far"}</span>}
      </p>
      {form?.scoring && <WhatScores of={form.scoring} />}
      {/* (Some of a season's may not be in yet: how many these are from, so nobody takes them for all of it.) */}
      {(form?.average || form?.against) && form.from < form.through && (
        <p data-from={form.from} className="mt-2.5 px-4 text-body-small font-bold">{`Stats from ${form.from} of ${form.through} ${l.season.words.episode.toLowerCase()}s`}</p>
      )}
      {form?.table && (
        <div className="mt-3 px-4">
          <TwoWay value={side} label="Faces or stats" data="pick-by" options={[{ id: "faces", label: "Faces" }, { id: "stats", label: "Stats" }]} onPick={setSide} />
        </div>
      )}
      {l.pick && side === "stats" && form?.table ? (
        <ByNumbers seasonId={l.season.id} asOf={before} table={form.table} picked={on.people ?? []} full={l.pick > 1 && !left} onPick={person} />
      ) : l.pick ? (
        <ul className="mt-3 grid grid-cols-5 gap-x-2 gap-y-2.5 px-4 max-[359px]:grid-cols-4">
          {people.map((p) => {
            const lit = !!on.people?.includes(p.id);
            const said = under(p.id);
            return (
              <li key={p.id}>
                <button type="button" data-cast={p.id} aria-pressed={lit} aria-label={`${p.name}${said ? `, ${said}` : ""}`} onClick={() => person(p.id)} className="nd-press block w-full text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground">
                  <Shot src={p.photo} name={p.name} className={`h-[82px] w-full ${lit ? "outline-[3px] outline-foreground" : l.pick > 1 && !left ? "opacity-45" : ""}`} />
                  <span className="mt-1.5 block w-full text-detail font-bold leading-[1.05]">
                    <FitName px={13}>{p.name}</FitName>
                  </span>
                  {said && <span data-under className="mt-0.5 block whitespace-nowrap text-detail font-semibold leading-tight text-foreground/75">{said}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <ol className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-5">
          {l.asks.map((q) => (
            <Question key={q.id} q={q} said={on.answers?.[q.id] ?? null} often={form?.often?.[q.id] ?? null} onSay={(key) => setOn((x) => ({ ...x, answers: { ...x.answers, [q.id]: key } }))} word={l.season.words.episode} />
          ))}
        </ol>
      )}
      <Foot>
        <Yellow data-next="begin" off={!ready} busy={going} line={!ready ? undefined : tonight ? (when ?? " ") : "Press it as yours starts"} onClick={start}>
          {!ready ? `${left} to go` : tonight ? "Watch along" : `Start ${epName(l.season.words, l.episode.n)}`}
        </Yellow>
        {tonight && ready && <p className="mt-2 text-center text-body-small font-semibold text-foreground/85">Change them till it starts.</p>}
      </Foot>
      {/* (A private one's is its host's to run: whoever's in it is somebody they asked.) */}
      {!l.private && l.you.open && (
        <button type="button" data-leave onClick={leave} className="nd-press mx-auto mb-[calc(8px+env(safe-area-inset-bottom,0px))] block h-11 px-6 text-body-small font-bold text-foreground/75 focus-visible:outline-2 focus-visible:outline-foreground">
          Leave
        </button>
      )}
    </main>
  );
}

/** Everybody by the numbers, points first: the app's own table (../stats/stats-table.tsx), a tap anywhere on a row picking them. */
function ByNumbers({ seasonId, asOf, table, picked, full, onPick }: { seasonId: string; asOf: AsOf; table: NonNullable<LobbyForm["table"]>; picked: string[]; full: boolean; onPick: (id: string) => void }) {
  const [key, setKey] = useState(table.chips[0].key);
  const [sort, setSort] = useState<TableSort | null>(null);
  const chip = table.chips.find((c) => c.key === key) ?? table.chips[0];
  const s = sort && chip.cols.some((c) => c.id === sort.col) ? sort : firstSort(chip.cols[0], true);
  return (
    <div data-by-numbers={table.rows.length} className="mt-3 px-4">
      <TableChips
        chips={table.chips}
        value={chip.key}
        label="What to sort by"
        onPick={(k) => {
          setKey(k);
          setSort(null);
        }}
      />
      <div className="mt-2">
        <StatsTableView
          table={table}
          chip={chip}
          rows={table.rows}
          sort={s}
          onSort={setSort}
          onOpen={(r) => onPick(r.id)}
          pick={{ why: (r) => (full && !picked.includes(r.id) ? "Take one off first" : null), picked: (r) => picked.includes(r.id), onToggle: (r) => onPick(r.id) }}
          sport={false}
          look={(r) => <Peek tiny at="left-8 size-[30px]" seasonId={seasonId} asOf={asOf} who={{ name: r.name, photo: r.photo }} called={r.short} choose={picked.includes(r.id) ? { label: `Take ${r.short} off`, quiet: true, onChoose: () => onPick(r.id) } : { label: `Pick ${r.short}`, off: full, note: full ? "Take one off first" : undefined, onChoose: () => onPick(r.id) }} />}
          restLabel={(n) => `Nothing counted yet, ${n}`}
        />
      </div>
      <p className="pt-2.5 text-detail font-semibold text-foreground/75">{table.through.replace(/, as far as you've watched$/, "")}</p>
    </div>
  );
}

/** What's to do, held at the foot however long the page is. */
export const Foot = ({ children }: { children: ReactNode }) => (
  <div className="sticky bottom-0 z-10 mt-auto bg-[linear-gradient(180deg,transparent,var(--background)_22px)] px-4 pb-[calc(18px+env(safe-area-inset-bottom,0px))] pt-8">{children}</div>
);
export const Shot = ({ src, name, className = "" }: { src: string | null; name: string; className?: string }) => (
  <span className={`relative block overflow-hidden rounded-[3px] bg-secondary ${className}`}>
    <Photo src={src} name={name} className="!absolute inset-0 size-full !object-[50%_12%]" />
  </span>
);

/** One question and its answers: two words side by side, or everybody it could be, along a row that goes on past the edge. `more`: one last answer that isn't the question's own. */
export function Question({ q, said, onSay, more, often = null, word = "Episode" }: { q: Ask; said: string | null; onSay: (key: string) => void; more?: { key: string; label: string }; /** In how many of the season's so far it's happened. */ often?: { yes: number; of: number } | null; word?: string }) {
  const people = q.choices.filter((c) => c.person).sort((a, b) => a.label.localeCompare(b.label));
  const words = [...q.choices.filter((c) => !c.person), ...(more ? [{ ...more, photo: null, person: false }] : [])];
  return (
    <li data-ask={q.id}>
      <h2 id={`ask-${q.id}`} className="px-4 text-num font-bold leading-tight">
        {q.question}
      </h2>
      {often && <p data-often className="mt-0.5 px-4 text-body-small font-semibold text-foreground/75">{`${often.yes} of ${often.of} ${word.toLowerCase()}${often.of === 1 ? "" : "s"} so far`}</p>}
      {people.length > 0 && (
        <div role="group" aria-labelledby={`ask-${q.id}`} className="mt-2.5 flex gap-2 overflow-x-auto overscroll-x-contain px-4 py-[3px] [scrollbar-width:none]">
          {people.map((c) => {
            const lit = said === c.key;
            return (
              <button key={c.key} type="button" data-say={c.key} aria-pressed={lit} aria-label={c.label} onClick={() => onSay(c.key)} className="nd-press w-[70px] flex-none text-center focus-visible:outline-2 focus-visible:outline-foreground">
                <Shot src={c.photo} name={c.label} className={`h-[78px] w-full ${lit ? "outline-[3px] outline-foreground" : said ? "opacity-55" : ""}`} />
                <span className="mt-1.5 block w-full text-detail font-bold leading-[1.05]">
                  <FitName px={13}>{c.label}</FitName>
                </span>
              </button>
            );
          })}
        </div>
      )}
      {words.length > 0 && (
        <div role="group" aria-labelledby={`ask-${q.id}`} className={`px-4 ${people.length ? "mt-2 flex flex-wrap gap-1.5" : "mt-2.5 grid gap-1.5"}`} style={people.length ? undefined : { gridTemplateColumns: `repeat(${words.length > 3 ? 2 : words.length}, minmax(0, 1fr))` }}>
          {words.map((c) => (
            <button key={c.key} type="button" data-say={c.key} aria-pressed={said === c.key} onClick={() => onSay(c.key)} className={`nd-press min-h-[52px] rounded-[3px] px-3 py-1.5 text-body font-bold leading-tight focus-visible:outline-2 focus-visible:outline-foreground ${said === c.key ? "chosen" : "bg-foreground/[.07] text-foreground/85"}`}>
              {c.label}
            </button>
          ))}
        </div>
      )}
    </li>
  );
}
