"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, Trophy } from "lucide-react";
import { called, beatWords, doorOf, headOf, namesOf, yoursOf } from "@/lib/game/whos-won-words";
import { betweenIn, winsIn, type WonBand, type WonRun } from "@/lib/game/whos-won";
import { openCouchSheet } from "../couch/couch-sheets";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { useMe } from "../session";
import { Rows } from "../settings/rows";
import { Avatar } from "../ui/bars";
import { SectionHead } from "../ui/parts";
import { ShowArt } from "../ui/show-bar";
import { Board } from "./board";
import { WonRow } from "./door";
import { Between, Came, count, FaceOff, Headline, Mark, mostIn, onBands, OnRow, Poster, Result, useColour, useWon, wash } from "./pieces";

// Who's won's pages (docs/design-round/whos-won.md): everybody, as the scoreboard; you and somebody; your record; a season. A tap on a face is you and them,
// on yours your record, on a game that game.

/** Everybody: who's won the most, said large in their colour; what's still on; and every game with where everybody came. */
export function Everybody({ onPerson, onSeason }: { onPerson: (id: string) => void; onSeason: (band: string) => void }) {
  const { w, me } = useWon();
  const colour = useColour();
  const h = headOf(w, me);
  const some = w.games.length + w.runs.length > 0;
  const on = onBands(w);
  const [one, two] = h.top.map(colour);
  const alone = h.top.length === 1;
  if (!some && !on.length)
    return (
      <section data-won="none" className="px-4 pt-7">
        <Headline>{h.head}</Headline>
        <p className="type-body mt-3 text-pretty text-muted-foreground">Finish a game with somebody, and who won it is kept here.</p>
      </section>
    );
  return (
    <div data-won={some ? "some" : "on"} className="pb-12">
      <section
        data-leader={h.top.map((i) => w.people[i].name).join(" ")}
        className={h.top.length ? "px-4 pb-4 pt-6" : "px-4 pb-5 pt-7"}
        style={!one ? undefined : { backgroundImage: alone ? wash(one) : `linear-gradient(180deg, transparent 45%, var(--background) 100%), linear-gradient(100deg, color-mix(in oklab, ${one} 44%, transparent) 0%, color-mix(in oklab, ${two ?? one} 40%, transparent) 42%, transparent 82%)` }}
      >
        {/* Level at the top: their faces side by side, the sentence under them. */}
        <div className={alone ? "flex items-center gap-4" : ""}>
          {h.top.length > 0 && (
            <span className={alone ? "" : "mb-4 flex flex-wrap gap-3"}>
              {h.top.slice(0, 4).map((i) => (
                <Mark key={i} i={i} size={alone ? 96 : h.top.length > 3 ? 64 : 80} />
              ))}
            </span>
          )}
          <Headline className="min-w-0 flex-1">{h.head}</Headline>
        </div>
        {h.line && <p className={`type-body text-pretty ${alone ? "mt-4" : "mt-3"} ${h.top.length ? "" : "text-muted-foreground"}`}>{h.line}</p>}
      </section>
      {some && on.length > 0 && <StillOn bands={on} />}
      <Board onPerson={onPerson} onSeason={onSeason} />
      {!some && (
        <section data-on-now className="pt-7">
          <SectionHead title="On now" />
          <div className="border-b border-border">
            {on.map((b) => (
              <OnRow key={b.id} band={b} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/** The seasons that aren't over, for you: one stands; more are a row, with how many. */
function StillOn({ bands }: { bands: WonBand[] }) {
  const [open, setOpen] = useState(false);
  if (bands.length === 1)
    return (
      <div className="border-b border-border">
        <OnRow band={bands[0]} />
      </div>
    );
  return (
    <div data-still-on={bands.length} className="border-b border-border">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="nd-press flex min-h-14 w-full items-center gap-3 border-t border-border px-4 py-1.5 text-left">
        <span className="flex flex-none" aria-hidden>
          {bands.slice(0, 3).map((b, i) => (
            <span key={b.id} className={`rounded-[2px] shadow-[0_0_0_2px_var(--background)] ${i ? "-ml-2" : ""}`} style={{ zIndex: 3 - i, position: "relative" }}>
              <Poster b={b} w={24} />
            </span>
          ))}
        </span>
        <span className="type-row min-w-0 flex-1">{bands.length} seasons still on</span>
        <ChevronDown className={`size-[18px] flex-none text-muted-foreground transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && bands.map((b) => <OnRow key={b.id} band={b} />)}
    </div>
  );
}

/** You and somebody: how many times each has beaten the other, and every game it's made of. */
export function Together({ them }: { them: number }) {
  const { w, me, couchId } = useWon();
  const b = betweenIn(w, me, them);
  const said = beatWords(called(w, them, me), b);
  // Nothing longer between you: the weeks each has won.
  const weeks = (k: "you" | "them") => b.weeks.reduce((n, x) => n + x[k], 0);
  const [you, their] = b.games.length ? [b.you, b.them] : [weeks("you"), weeks("them")];
  return (
    <div data-together={w.people[them].name} className="pb-12">
      <FaceOff them={them} you={you} their={their} onFace={couchId ? () => openCouchSheet({ kind: "person", couchId, userId: w.people[them].id }) : undefined} />
      <div className="px-4 pb-6 pt-5 text-center">
        <Headline>{said.head}</Headline>
        {said.line && <p className="type-body mx-auto mt-2 max-w-[320px] text-pretty text-muted-foreground">{said.line}</p>}
      </div>
      {b.games.length + b.weeks.length > 0 && <Between them={them} b={b} />}
    </div>
  );
}

/** You: won how many of how many, where you came in every one, and you against each of them. `whole`: the page itself, where it isn't under this one. */
export function Yours({ onPerson, whole }: { onPerson: (id: string) => void; whole?: () => void }) {
  const { w, me } = useWon();
  const self = useMe();
  const colour = useColour();
  const s = winsIn(w);
  const said = yoursOf(s, me);
  const games = me < 0 ? [] : w.games.filter((g) => g.at[me] !== null);
  const runs = me < 0 ? [] : w.runs.filter((r) => r.played[me]);
  const on = me < 0 ? [] : onBands(w).filter((b) => w.on.some((g) => g.band === b.id && g.at[me] !== null));
  const mine = me < 0 ? null : colour(me);
  return (
    <div data-yours={s.rows.find((r) => r.i === me)?.won ?? ""} className="pb-12">
      <section className="px-4 pb-5 pt-6" style={mine ? { backgroundImage: wash(mine) } : undefined}>
        <div className="flex items-center gap-4">
          {me >= 0 ? (
            <Mark i={me} size={96} />
          ) : (
            // (Not in any of it yet: your face all the same.)
            <span className="flex-none rounded-[3px] outline-2 outline-offset-2 outline-foreground">
              <Avatar id={self.id} name={self.name} size={96} />
            </span>
          )}
          <Headline className="min-w-0 flex-1">{said.head}</Headline>
        </div>
        {said.line && <p className="type-body mt-4 text-pretty">{said.line}</p>}
      </section>
      {games.length > 0 && (
        <>
          <SectionHead title="Where you came" className="pt-3" />
          <Came games={games} />
        </>
      )}
      {runs.map((r) => (
        <p key={r.id} data-came-weeks={r.name} className="type-row border-b border-border px-4 py-3.5 font-normal">
          You won <b className="type-num mx-0.5 text-num">{r.games.filter((g) => g.who.includes(me)).length}</b> of {count(r.played[me], ...r.part)}, {r.name} on {w.bands.find((b) => b.id === r.band)?.name}
        </p>
      ))}
      <AgainstEach onPerson={onPerson} />
      {!games.length && !runs.length && on.length > 0 && (
        <section data-on-now className="pt-3">
          <SectionHead title="On now" />
          <div className="border-b border-border">
            {on.map((b) => (
              <OnRow key={b.id} band={b} />
            ))}
          </div>
        </section>
      )}
      {whole && <Whole onClick={whole} />}
    </div>
  );
}

/** From where a door landed you to the page itself. */
function Whole({ onClick }: { onClick: () => void }) {
  const { all, me } = useWon();
  return (
    <div className="px-4 pt-6">
      <Rows>
        <WonRow icon={Trophy} title="Everybody’s wins" said={doorOf(all, me)} data="everybody" onClick={onClick} />
      </Rows>
    </div>
  );
}

/** How many times you've beaten each of them, and they you: two columns that say what they count. */
function AgainstEach({ onPerson }: { onPerson: (id: string) => void }) {
  const { w, me } = useWon();
  const rows = me < 0 ? [] : w.people.flatMap((p, i) => (i === me || p.gone ? [] : [{ p, i, ...betweenIn(w, me, i) }])).filter((r) => r.games.length);
  if (!rows.length) return null;
  const cell = "type-num w-[52px] flex-none text-center text-num-lead";
  return (
    <section data-against-each={rows.length}>
      <SectionHead title="You against each of them" className="pt-8" />
      <p className="type-small -mt-1 flex justify-end gap-3 pb-2 pl-4 pr-[42px] text-center leading-tight text-muted-foreground" aria-hidden>
        <span className="w-[52px]">You beat them</span>
        <span className="w-[52px]">They beat you</span>
      </p>
      <ul className="border-y border-border">
        {rows
          .sort((a, b) => b.you - b.them - (a.you - a.them) || b.games.length - a.games.length || a.p.name.localeCompare(b.p.name))
          .map(({ p, i, you, them, games }) => (
            <li key={p.id} className="border-t border-border first:border-t-0">
              <button type="button" data-against={p.name} onClick={() => onPerson(p.id)} aria-label={`${p.name}: you beat them ${you}, they beat you ${them}, in ${count(games.length, "game")}`} className="nd-press flex min-h-[60px] w-full items-center gap-3 px-4 text-left">
                <Mark i={i} size={36} />
                <span className="min-w-0 flex-1">
                  <b className="type-row block truncate">{p.name}</b>
                  <small className="type-small block text-muted-foreground">{count(games.length, "game")}</small>
                </span>
                <b className={`${cell} ${you >= them ? "" : "text-muted-foreground"}`}>{you}</b>
                <b className={`${cell} ${them >= you ? "" : "text-muted-foreground"}`}>{them}</b>
                <ChevronRight className="-mr-1 size-[18px] flex-none text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
      </ul>
    </section>
  );
}

// ---------- a season ----------

/** A season's own top: its picture, its name, what it came to (null while that's on its way: its line's room is kept). */
export function SeasonHead({ band, line }: { band: WonBand; line: string | null }) {
  return (
    <div className="relative isolate flex min-h-[214px] flex-col justify-end overflow-hidden px-4 pb-5">
      {/* (With only a poster, its own lettering would be under the title: there it's a colour more than a picture.) */}
      <ShowArt seasonId={`won-page-${band.id}`} artUrl={band.wide ?? band.art} name={band.name} bare position="50% 30%" className={`absolute inset-0 -z-[2] size-full ${band.wide ? "" : "opacity-45"}`} />
      <span aria-hidden className="absolute inset-0 -z-[1]" style={{ background: "linear-gradient(180deg, rgba(11,14,21,.35) 0%, rgba(11,14,21,.1) 40%, rgba(11,14,21,.72) 78%, var(--background) 100%)" }} />
      <h1 tabIndex={-1} className="type-title text-balance outline-none [text-shadow:0_2px_20px_rgba(0,0,0,.45)]">
        {band.name}
      </h1>
      <p data-season-line className="type-row mt-2.5 text-pretty text-white/85">{line ?? "\u00a0"}</p>
    </div>
  );
}

const PAGE = 20;
/** A season's games: each who won it, by how much, and everybody after them; its one-week ones as one, each a line. */
export function Season({ whole }: { whole?: () => void }) {
  const { w } = useWon();
  const [shown, setShown] = useState(PAGE);
  if (!w.games.length && !w.runs.length)
    return (
      <p data-season-none className="type-body px-4 pt-4 text-muted-foreground">
        When a game here ends, who won it and by how much is kept here.
      </p>
    );
  return (
    <div data-season-page={w.games.length + w.runs.length} className="pb-12">
      <div className="flex flex-col gap-2.5 px-4 pt-2">
        {w.games.slice(0, shown).map((g) => (
          <Result key={g.id} g={g} />
        ))}
        {w.games.length > shown && (
          <button type="button" data-season-more onClick={() => setShown(shown + PAGE)} className="nd-press type-row grid h-12 w-full place-items-center rounded-[4px] bg-card">
            {count(w.games.length - shown, "older game")}
          </button>
        )}
        {w.runs.map((r) => (
          <Run key={r.id} r={r} />
        ))}
      </div>
      {whole && <Whole onClick={whole} />}
    </div>
  );
}

const LINES = 6;
/** A season's one-week games as one: whose the most were, a face for each in order, then a line each, the last first. */
function Run({ r }: { r: WonRun }) {
  const { w, all: whole, me } = useWon();
  const colour = useColour();
  const [all, setAll] = useState(false);
  const most = mostIn(r);
  const top = most.filter((x) => x.n === most[0].n).map((x) => x.i);
  const c = top.length === 1 ? colour(top[0]) : null;
  const lines = [...r.games].reverse();
  const of = count(r.games.length, ...r.part);
  return (
    <article data-run={r.name} className="overflow-hidden rounded-[6px] bg-card" style={c ? { backgroundImage: `linear-gradient(100deg, color-mix(in oklab, ${c} 34%, transparent) 0%, transparent 62%)` } : undefined}>
      <div className="flex items-center gap-3.5 p-3.5 pb-3">
        {top.length === 1 && <Mark i={top[0]} size={64} />}
        <span className="min-w-0 flex-1">
          <b className="type-section block text-balance">{top.length ? `${namesOf(w, top, me)} won the most` : "Nobody won one"}</b>
          <span className="type-row mt-1.5 block text-pretty font-normal">
            {r.name}
            {top.length ? `, ${most[0].n}${top.length > 1 ? " each," : ""} of ${of}` : `, ${of}`}
          </span>
          {whole.games.length > 0 && <small className="type-small block text-muted-foreground">Not counted in the games won</small>}
        </span>
      </div>
      {r.games.length > 2 && (
        <div aria-hidden>
          <div className="grid grid-cols-9 gap-[5px] px-3.5 pb-1">
            {r.games.map((g) => {
              const who = g.who.includes(me) ? me : g.who[0];
              return (
                <span key={g.id} className={`relative block rounded-[3px] [&>span]:!size-full ${who === me ? "outline-2 outline-foreground" : ""}`} style={{ aspectRatio: 1 }}>
                  {who === undefined ? <span className="block rounded-[3px] bg-secondary" /> : <Avatar id={w.people[who].id} name={w.people[who].name} size={32} bot={w.people[who].gone === "bot"} />}
                  {g.who.length > 1 && <b className="type-num absolute -bottom-0.5 -right-0.5 rounded-[2px] bg-background px-0.5 text-badge">+{g.who.length - 1}</b>}
                </span>
              );
            })}
          </div>
          <p className="type-small flex justify-between px-3.5 pb-2 pt-1 text-muted-foreground">
            <span>{r.games[0].when}</span>
            <span>{r.games.at(-1)!.when}</span>
          </p>
        </div>
      )}
      <ul className="border-t border-foreground/10">
        {lines.slice(0, all ? undefined : LINES).map((g) => (
          <li key={g.id} className="border-t border-border first:border-t-0">
            <NavLink href={paths.gamePage(g.seasonId, g.id)} data-run-game={g.when} className="nd-press flex min-h-11 items-center gap-3 px-3.5 py-1.5">
              <span className="type-row min-w-0 flex-1">
                {g.when}
                {g.name !== r.name && <small className="type-small block font-normal text-muted-foreground">{g.name}</small>}
              </span>
              <span className="type-small flex-none text-right text-muted-foreground">{g.who.length ? `${namesOf(w, g.who, me)} won` : "Nobody won"}</span>
              <ChevronRight className="-mr-1 size-[18px] flex-none text-muted-foreground" aria-hidden />
            </NavLink>
          </li>
        ))}
      </ul>
      {!all && lines.length > LINES && (
        <button type="button" data-run-all onClick={() => setAll(true)} className="nd-press flex min-h-11 w-full items-center gap-2 border-t border-border px-3.5 text-left text-row font-semibold">
          <span className="flex-1">All {lines.length}</span>
          <ChevronDown className="size-[18px] flex-none text-muted-foreground" aria-hidden />
        </button>
      )}
    </article>
  );
}
