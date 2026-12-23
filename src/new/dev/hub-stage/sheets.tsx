"use client";

// Channels' sheets (docs/design-round/hub-channels.md): everyone on one show, the shelf of finished seasons, and a note left for someone at
// an episode they haven't reached; and, down the page, where everyone is on everything at once.
import { ArrowUpRight, BarChart3, Mail } from "lucide-react";
import { createContext, useContext, useState, type ReactNode } from "react";
import { ordinal } from "../../games";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { useStatsPage } from "../../show/stats";
import { Sheet } from "../../ui/sheet";
import { toast } from "../../ui/toast";
import type { Person } from "../hub-lab/model";
import { Face, Faces, small, useAsk, useSince } from "./kit";
import type { News, Stage, Watch } from "./model";

const WhoContext = createContext<(w: Watch) => void>(() => {});
const ShelfContext = createContext<() => void>(() => {});
const NoteContext = createContext<(p: Person, w: Watch) => void>(() => {});
export const useWho = () => useContext(WhoContext);
export const useShelf = () => useContext(ShelfContext);
export const useNote = () => useContext(NoteContext);

export function Sheets({ st, onSeen, children }: { st: Stage; onSeen: (seasonId: string, n: number) => void; children: ReactNode }) {
  const [who, setWho] = useState<Watch | null>(null);
  const [whoOpen, setWhoOpen] = useState(false);
  const [shelf, setShelf] = useState(false);
  const [note, setNote] = useState<{ p: Person; w: Watch } | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const leave = (p: Person, w: Watch) => {
    setWhoOpen(false);
    setNote({ p, w });
    setNoteOpen(true);
  };
  return (
    <WhoContext.Provider
      value={(w) => {
        setWho(w);
        setWhoOpen(true);
      }}
    >
      <ShelfContext.Provider value={() => setShelf(true)}>
        <NoteContext.Provider value={leave}>
          {children}
          <Sheet open={whoOpen} onOpenChange={setWhoOpen} title={who?.s.name ?? ""} subtitle={who ? `${who.who.length === 1 ? "One of you" : `${who.who.length} of you`} on it, ${who.out} of ${who.total} out` : ""}>
            {who && <WhoBody st={st} w={[...st.mine, ...st.theirs, ...st.finished].find((x) => x.id === who.id) ?? who} onSeen={onSeen} close={() => setWhoOpen(false)} />}
          </Sheet>
          <Sheet open={shelf} onOpenChange={setShelf} title="Finished" subtitle="One comes back to your row when somebody starts it">
            <div className="grid grid-cols-3 gap-x-3 gap-y-5">
              {st.finished.map((w) => (
                <NavLink key={w.id} href={paths.show(w.id)} channel data-art-scope className="nd-press block">
                  <span className="block aspect-[2/3] overflow-hidden rounded-[4px] bg-card">
                    {/* eslint-disable-next-line @next/next/no-img-element -- the season's own poster */}
                    {w.poster && <img src={w.poster.split("#")[0]} alt="" data-art={w.id} draggable={false} className="size-full object-cover" />}
                  </span>
                  <span className="mt-2 block text-row font-semibold leading-tight">{w.s.full}</span>
                  <span className="mt-0.5 block text-detail text-muted-foreground">{w.when ?? `${w.total} episodes`}</span>
                </NavLink>
              ))}
            </div>
          </Sheet>
          <Sheet open={noteOpen} onOpenChange={setNoteOpen} title={note ? `A note for ${note.p.name}` : ""} subtitle={note ? `${note.w.s.full}. It waits at the episode you pick` : ""}>
            {note && <NoteBody key={`${note.p.id}${note.w.id}`} p={note.p} w={note.w} close={() => setNoteOpen(false)} />}
          </Sheet>
        </NoteContext.Provider>
      </ShelfContext.Provider>
    </WhoContext.Provider>
  );
}

/** Everyone on a show, furthest first, each with the one thing to do about where they are: ask, or leave them a note. */
function WhoBody({ st, w, onSeen, close }: { st: Stage; w: Watch; onSeen: (seasonId: string, n: number) => void; close: () => void }) {
  const ask = useAsk();
  const leave = useNote();
  const stats = useStatsPage();
  const game = st.m.games.find((g) => g.seasonId === w.id);
  const me = w.s.mine;
  const rows = [...w.who].sort((a, b) => b.n - a.n || Number(b.p.you) - Number(a.p.you));
  return (
    <div>
      <Season w={w} />
      <div className="mt-4">
        {rows.map(({ p, n }) => {
          const news: News | undefined = st.news.find((x) => x.p.id === p.id && x.w.id === w.id);
          const gap = me == null ? null : n - me;
          const line = p.you ? `Episode ${n}` : gap == null ? `Episode ${n}` : n === 0 ? "Not started" : gap === 0 ? `Episode ${n}, with you` : `Episode ${n}, ${Math.abs(gap)} ${gap > 0 ? "ahead" : "behind"}`;
          return (
            <div key={p.id} data-who-row={p.name} className="flex min-h-[64px] items-center gap-3.5 border-t border-border first:border-t-0">
              <Face p={p} size={40} ring={p.you ? "you" : "none"} />
              <span className="min-w-0 flex-1">
                <b className="block text-row font-bold">{p.you ? "You" : p.name}</b>
                <span className="block text-detail text-muted-foreground">
                  {line}
                  {news ? `, ${news.ago}` : ""}
                </span>
              </span>
              {p.you && n < w.out && (
                <button type="button" onClick={() => onSeen(w.id, n + 1)} className="nd-press h-11 rounded-full bg-foreground/10 px-3.5 text-body-small font-bold">
                  I&rsquo;ve seen Ep {n + 1}
                </button>
              )}
              {!p.you && gap != null && gap < 0 && (
                <button type="button" onClick={() => leave(p, w)} className="nd-press flex h-11 items-center gap-1.5 rounded-full bg-foreground/10 px-3.5 text-body-small font-bold">
                  <Mail className="size-4" aria-hidden />
                  Leave a note
                </button>
              )}
              {!p.you && (gap == null || gap === 0) && n > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    close();
                    ask({ key: `${p.id}${w.id}`, p, w, n, at: 0, verb: "", ago: "", open: true });
                  }}
                  className="nd-press h-11 rounded-full bg-foreground/10 px-3.5 text-body-small font-bold"
                >
                  Ask {p.name}
                </button>
              )}
            </div>
          );
        })}
      </div>
      {/* For whoever wants more than where we are: my place in the game on it, and the season's own numbers, up to my episode. */}
      {game && (
        <NavLink href={paths.gamePage(game.seasonId, game.leagueId)} data-who-game className="nd-press mt-2 flex min-h-[60px] items-center gap-3.5 border-t border-border">
          <span className="type-num w-10 flex-none text-center text-num">{game.rank ? ordinal(Number(game.rank.replace(/^T/, ""))) : ""}</span>
          <span className="min-w-0 flex-1">
            <b className="block text-row font-bold">{game.name}</b>
            <span className="block text-detail text-muted-foreground">{game.fact || game.line}</span>
          </span>
          <ArrowUpRight className="size-[18px] flex-none text-muted-foreground" aria-hidden />
        </NavLink>
      )}
      {(me ?? 0) > 0 && (
        <button
          type="button"
          onClick={() => {
            close();
            stats.openAt(null, w.id);
          }}
          className="nd-press flex min-h-[60px] w-full items-center gap-3.5 border-t border-border text-left"
        >
          <span className="grid w-10 flex-none place-items-center">
            <BarChart3 className="size-5" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <b className="block text-row font-bold">The season in numbers</b>
            <span className="block text-detail text-muted-foreground">Everyone on it, up to Episode {me}</span>
          </span>
          <ArrowUpRight className="size-[18px] flex-none text-muted-foreground" aria-hidden />
        </button>
      )}
      {me != null && me < w.out && (
        <NavLink href={paths.watch(w.id, me + 1)} className="nd-press mt-4 flex h-[52px] items-center justify-center rounded-[3px] bg-foreground text-row font-bold text-background">
          Watch Episode {me + 1}
        </NavLink>
      )}
    </div>
  );
}

/** What you'd tell them if they were there. They get it when they get there, and not a word before. */
function NoteBody({ p, w, close }: { p: Person; w: Watch; close: () => void }) {
  const at = w.who.find((x) => x.p.id === p.id)?.n ?? 0;
  const mine = w.s.mine ?? w.out;
  const eps = Array.from({ length: Math.max(1, mine - at) }, (_, i) => at + 1 + i);
  const [ep, setEp] = useState(eps[Math.min(2, eps.length - 1)]);
  const [text, setText] = useState("Wait till you see this one");
  return (
    <div>
      <div role="radiogroup" aria-label="Episode" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
        {eps.map((n) => (
          <button key={n} type="button" role="radio" aria-checked={n === ep} onClick={() => setEp(n)} className={`type-num grid size-12 flex-none place-items-center rounded-full text-num ${n === ep ? "bg-foreground/20 shadow-[inset_0_0_0_2px_var(--foreground)]" : "bg-foreground/[.08]"}`}>
            {n}
          </button>
        ))}
      </div>
      <p className="mt-3 text-body-small text-muted-foreground">
        {at === 0 ? `${p.name} hasn’t started` : `${p.name} is on Episode ${at}`}. They see it at Episode {ep}, and not a word before.
      </p>
      <textarea value={text} rows={3} onChange={(e) => setText(e.target.value)} aria-label={`Your note for ${p.name}`} className="mt-3 w-full resize-none rounded-[3px] border border-input bg-background px-3 py-3 text-body outline-0 focus:border-chyron-line" />
      <button
        type="button"
        data-note-leave
        disabled={!text.trim()}
        onClick={() => {
          close();
          toast(`Waiting for ${p.name} at Episode ${ep}`);
        }}
        className="nd-press mt-3 flex h-[52px] w-full items-center justify-center gap-2 rounded-[3px] bg-chyron text-row font-bold text-chyron-foreground"
      >
        <Mail className="size-[18px]" aria-hidden />
        Leave it at Episode {ep}
      </button>
    </div>
  );
}

// ---------- where everyone is, on everything ----------

/** The season as one line, its faces at the last episode each has seen, by share of its width (any phone's). */
export function Season({ w, size = 30 }: { w: Watch; size?: number }) {
  const { from } = useSince();
  const groups = new Map<number, Watch["who"]>();
  for (const x of w.who) groups.set(x.n, [...(groups.get(x.n) ?? []), x]);
  const total = Math.max(1, w.total);
  const pct = (n: number) => (Math.min(n, total) / total) * 100;
  void from;
  return (
    <span className="relative block h-[52px]" role="img" aria-label={w.who.map((x) => `${x.p.you ? "You" : x.p.name} on Episode ${x.n}`).join("; ")}>
      <span className="absolute inset-x-0 bottom-[18px] h-[2px] rounded-full bg-foreground/20" />
      <span className="absolute left-0 bottom-[18px] h-[2px] rounded-full bg-foreground/80" style={{ width: `${pct(w.out)}%` }} />
      {[...groups.entries()].map(([n, xs]) => {
        const few = xs.length > 3 ? [...xs.filter((x) => x.p.you), ...xs.filter((x) => !x.p.you)].slice(0, 2) : xs;
        const wide = size + (few.length - 1) * (size * 0.6) + (xs.length > few.length ? 22 : 0);
        // Its middle on the episode, held inside the line at either end.
        const left = `clamp(0px, calc(${pct(n)}% - ${wide / 2}px), calc(100% - ${wide}px))`;
        return (
          <span key={n} className="absolute bottom-0 flex flex-col items-center" style={{ left, width: wide, zIndex: xs.some((x) => x.p.you) ? 2 : 1 }}>
            <span className="flex items-center">
              {few.map((x, j) => (
                <Face key={x.p.id} p={x.p} size={size} className={`${j ? "-ml-3" : ""} ${x.p.you ? "z-[1]" : ""}`} />
              ))}
              {xs.length > few.length && <span className="type-num ml-1 text-detail">+{xs.length - few.length}</span>}
            </span>
            <span className="type-num mt-[5px] text-num-row leading-none">{n}</span>
          </span>
        );
      })}
    </span>
  );
}

export function Everyone({ st }: { st: Stage }) {
  const open = useWho();
  const rows = [...st.mine, ...st.theirs].filter((w) => w.out > 0 && w.who.length > 0);
  if (st.m.friends.length === 0 || rows.length < 2) return null;
  return (
    <section data-everyone className="px-4 pt-12">
      <h2 className="type-section hs-34">Where everyone is</h2>
      <div className="mt-2">
        {rows.map((w) => (
          <button key={w.id} type="button" data-show-row={w.s.name} onClick={() => open(w)} className="nd-press flex min-h-[84px] w-full items-center gap-4 text-left">
            <span className={`h-[63px] w-[42px] flex-none overflow-hidden rounded-[3px] bg-card ${w.yours ? "" : "opacity-60"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- the season's own poster */}
              {w.poster && <img src={small(w.poster).replace("/w92/", "/w154/")} alt={w.s.name} draggable={false} className="size-full object-cover" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-detail font-semibold text-foreground/80">{w.s.name}</span>
              <Season w={w} size={26} />
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

export { ArrowUpRight, Faces };
