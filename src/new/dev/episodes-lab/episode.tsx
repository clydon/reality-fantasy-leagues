"use client";

// The Episodes lab's one episode (docs/design-round/episodes-shape.md): its record with a row a moment (B) or a row a person (A), a fix on
// every row, and at the foot what else today's page holds. Development only.
import { useMemo, useState, type ComponentProps, type ReactNode } from "react";
import { CalendarDays, ChevronDown, ChevronRight, Crown, Eye, History, Play, Plus, RotateCcw } from "lucide-react";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { openEpisodeAsk } from "../../show/episode-ask";
import { useOpenReveal } from "../../show/reveal";
import { aired, type Lab } from "../../show/tonight/data";
import { Tag } from "../../show/tonight/parts";
import { AddSheet, Faces, MomentSheet, StateTag, useSaid, type Ctx, type Said } from "./fix";
import { ended, finalist, nightOf, paidOf, partsOf, pointsFor, signed, startedBy, sum, whoOf, worthOf, type Moment, type Part } from "./moments";

export function EpisodeRecord({ ctx, lab, ep, rows, turn }: { ctx: Ctx; lab: Lab; ep: number; rows: "moments" | "people"; turn: string | null }) {
  const { sc, facts, game, show } = ctx;
  const { added } = useSaid();
  const [opened, setOpened] = useState<Moment | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const openReveal = useOpenReveal();
  const parts = useMemo(() => {
    const ps = partsOf(facts, ep, sc, game, turn);
    // What the couch added stands in its part, being checked.
    for (const a of added.filter((x) => x.ep === ep)) {
      const p = ps.find((x) => x.id === a.moment.part) ?? ps[ps.length - 1];
      if (!p) continue;
      p.moments.push(a.moment);
      p.gap = null;
    }
    return ps;
  }, [facts, ep, sc, added, game, turn]);
  const row = lab.seen.find((e) => e.number === ep);
  const total = game ? sum(startedBy(game, ep).map((n) => nightOf(game, ep, n))) : null;
  const next = show.episodes?.reveal?.episode ?? null;
  return (
    <>
      <div className="flex items-start justify-between gap-3 px-4 pt-5">
        <span className="min-w-0">
          <h2 className="type-section">Episode {ep}</h2>
          <p className="type-small mt-1.5 text-muted-foreground">
            {lab.titles[ep] && <>“{lab.titles[ep]}” · </>}
            <span className="whitespace-nowrap">{[aired(row?.airAt)?.replace(",", ""), row?.stage === "early" ? "Early results" : null].filter(Boolean).join(" · ")}</span>
          </p>
        </span>
        <button type="button" data-add-moment onClick={() => setAdding("")} className="nd-press type-row flex h-11 flex-none items-center gap-1.5 rounded-[3px] pl-2.5 pr-3.5 font-bold outline-1 -outline-offset-1 outline-edge">
          <Plus className="size-[18px]" aria-hidden />
          Add a moment
        </button>
      </div>
      {next != null && ep === lab.mark && (
        <button type="button" data-next-out={next} onClick={() => openReveal(next)} className="nd-press mx-4 mt-4 flex min-h-[60px] w-[calc(100%-32px)] items-center gap-3 rounded-[4px] bg-card px-3.5 text-left">
          <Eye className="size-5 flex-none" aria-hidden />
          <span className="min-w-0 flex-1">
            <b className="type-row block">Episode {next} is out. Seen it?</b>
          </span>
          <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
        </button>
      )}
      {game && total != null && (
        <NavLink href={paths.game(ctx.seasonId, game.id, ep)} data-your-night className="nd-press mx-4 mt-2 flex min-h-11 items-center gap-2 border-b border-border">
          <span className="type-small flex-1 text-muted-foreground">You in {game.name}</span>
          <b data-your-total className="type-num w-14 text-right text-num">{signed(total)}</b>
          <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
        </NavLink>
      )}
      {turn && !parts.some((p) => p.id === "moved") && <p data-turn className="type-row mx-4 mt-3 rounded-[4px] bg-card px-3.5 py-2.5">{turn}</p>}
      {rows === "moments" ? parts.map((p) => <PartRows key={p.id} p={p} ctx={ctx} onOpen={setOpened} onAdd={setAdding} />) : <PeopleRows parts={parts} ctx={ctx} ep={ep} onOpen={setOpened} />}
      {!parts.length && <p className="type-row px-4 pt-6 text-muted-foreground">Nothing recorded yet</p>}
      <Foot ctx={ctx} ep={ep} />
      {opened && <MomentSheet ctx={ctx} moment={opened} onClose={() => setOpened(null)} />}
      {adding != null && <AddSheet ctx={ctx} ep={ep} seed={adding} onClose={() => setAdding(null)} />}
    </>
  );
}

/** What a row says about a fix or a second opinion, under its words: nothing unless there's news. */
function RowNews({ s, name, about }: { s: Said | undefined; name: string; about?: string }) {
  if (!s) return null;
  if (s.state)
    return (
      <span data-row-state={s.state} className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <StateTag state={s.state} />
        <span className="type-small min-w-0">{s.state === "checking" ? (s.by ? `${s.by}: ${s.says}` : s.says) : s.state === "fixed" ? (s.gone ? "It didn't happen" : s.says) : `It was ${name}`}</span>
      </span>
    );
  const said = (s.opinions ?? []).filter((o) => o.text);
  const no = said.filter((o) => o.no).map((o) => o.who.name);
  const yes = said.filter((o) => !o.no).map((o) => o.who.name);
  return (
    <span data-row-opinions className="type-small mt-1 block">
      {about && <span className="text-muted-foreground">{about}? </span>}
      {no.length ? `${no.join(" and ")} ${no.length > 1 ? "say" : "says"} no` : yes.length ? `${yes.join(" and ")} ${yes.length > 1 ? "agree" : "agrees"}` : `Asked ${(s.opinions ?? []).map((o) => o.who.name).join(" and ")}`}
    </span>
  );
}

// ---------- B: a row is a moment ----------

function MomentRow({ m, ctx, onOpen, first }: { m: Moment; ctx: Ctx; onOpen: (m: Moment) => void; first?: boolean }) {
  const { said } = useSaid();
  // Bright is what it paid you (so the bright ones add up to your total over them); muted, what it was worth to whoever had them.
  const paid = paidOf(m, ctx.game, ctx.facts);
  const worth = paid || worthOf(m, ctx.game, ctx.facts);
  const won = ended(m);
  const out = m.kind === "elimination" && !won && !finalist(m);
  const gone = said[m.key]?.gone;
  return (
    <button type="button" data-moment={m.key} onClick={() => onOpen(m)} className={`nd-press flex min-h-[60px] w-full items-center gap-3 py-2 text-left ${first ? "" : "border-t border-border"}`}>
      <span className={out ? "opacity-75 grayscale" : ""}>
        <Faces units={m.units} sc={ctx.sc} size={won ? 72 : 44} />
      </span>
      <span className="min-w-0 flex-1">
        <b className={`${won ? "type-head" : "type-row"} block`}>{whoOf(m.units, ctx.call, m.units.every((u) => u.group) ? 3 : 2)}</b>
        <span className="type-small mt-0.5 flex min-w-0 items-center gap-1.5 text-muted-foreground">
          {out && <Tag tone="live">Out</Tag>}
          {won && <Crown className="size-4 flex-none text-good" aria-hidden />}
          <span className="min-w-0">
            <span className={gone && !said[m.key]?.about ? "line-through decoration-1" : ""}>{m.label}</span>
            {m.sources.length === 1 && <span className="whitespace-nowrap"> · 1 source</span>}
          </span>
        </span>
        <RowNews s={said[m.key]} name={whoOf(m.units, ctx.call)} about={said[m.key]?.about && m.units.length > 1 ? ctx.call(said[m.key].about!) : undefined} />
      </span>
      {worth != null && m.kind !== "group" && !gone && !m.key.startsWith("added:") && <b className={`type-num w-12 flex-none text-right text-num ${paid ? "" : "text-muted-foreground"}`}>{signed(worth)}</b>}
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

function PartRows({ p, ctx, onOpen, onAdd }: { p: Part; ctx: Ctx; onOpen: (m: Moment) => void; onAdd: (text: string) => void }) {
  const [all, setAll] = useState(false);
  const lead = p.moments.filter((m) => !m.minor);
  const minor = p.moments.filter((m) => m.minor);
  const paidMinor = sum(minor.map((m) => paidOf(m, ctx.game, ctx.facts)));
  const lower = (s: string) => s[0].toLowerCase() + s.slice(1);
  return (
    <section data-part={p.id} className="px-4 pt-5">
      <h3 className="type-label pb-1 text-muted-foreground">{p.name}</h3>
      {p.gap && (
        <button type="button" data-gap={p.gap.type} onClick={() => onAdd(`won ${p.gap!.label.toLowerCase()}`)} className="nd-press flex min-h-11 w-full items-center gap-3 text-left">
          <span className="type-row min-w-0 flex-1 font-normal text-muted-foreground">No winner recorded</span>
          <span className="type-row font-bold underline decoration-input underline-offset-4">Add</span>
        </button>
      )}
      {lead.map((m, i) => (
        <MomentRow key={m.key} m={m} ctx={ctx} onOpen={onOpen} first={!i && !p.gap} />
      ))}
      {minor.length > 0 && !all && (
        <button type="button" data-minor onClick={() => setAll(true)} className={`nd-press flex min-h-12 w-full items-center gap-3 py-2 text-left ${lead.length || p.gap ? "border-t border-border" : ""}`}>
          <span className="type-small min-w-0 flex-1 text-muted-foreground">
            {minor.map((m, i) => (
              <span key={m.key}>
                {i ? " · " : ""}
                {i ? lower(m.label) : m.label} <b className="type-num text-foreground/80">{sum(m.units.map((u) => u.people.length))}</b>
              </span>
            ))}
          </span>
          {paidMinor !== 0 && <b className="type-num w-12 flex-none text-right text-num">{signed(paidMinor)}</b>}
          <ChevronDown className="size-4 flex-none text-muted-foreground" aria-hidden />
        </button>
      )}
      {all && minor.map((m) => <MomentRow key={m.key} m={m} ctx={ctx} onOpen={onOpen} />)}
    </section>
  );
}

// ---------- A: a row is a person ----------

/** The fewest who did it first (theirs alone says more than their tribe's), who left before that. */
const weight = (m: Moment) => sum(m.units.map((u) => u.people.length)) - (m.kind === "elimination" ? 99 : 0);

function PeopleRows({ parts, ctx, ep, onOpen }: { parts: Part[]; ctx: Ctx; ep: number; onOpen: (m: Moment) => void }) {
  const { sc, game, call } = ctx;
  const { said } = useSaid();
  const [open, setOpen] = useState<string | null>(null);
  const moments = parts.flatMap((p) => p.moments);
  const mine = startedBy(game, ep);
  const of = (n: string) => moments.filter((m) => m.units.some((u) => u.people.includes(n))).sort((a, b) => weight(a) - weight(b));
  const names = sc.cast.map((c) => c.name).filter((n) => of(n).length);
  const by = (a: string, b: string) => nightOf(game, ep, b) - nightOf(game, ep, a) || of(b).length - of(a).length;
  const groups = [
    { head: "Your team", rows: names.filter((n) => mine.includes(n)).sort(by) },
    { head: mine.length ? "Everyone else" : "Everyone", rows: names.filter((n) => !mine.includes(n)).sort(by) },
  ].filter((g) => g.rows.length);
  return groups.map((g) => (
    <section key={g.head} className="px-4 pt-5">
      <h3 className="type-label pb-1 text-muted-foreground">{g.head}</h3>
      {g.rows.map((n, i) => {
        const night = of(n);
        return (
          <div key={n} className={i ? "border-t border-border" : ""}>
            <button type="button" data-person={n} aria-expanded={open === n} onClick={() => setOpen(open === n ? null : n)} className="nd-press flex min-h-[68px] w-full items-center gap-3 py-2 text-left">
              <Faces units={[{ name: n, group: false, people: [n] }]} sc={sc} size={48} />
              <span className="min-w-0 flex-1">
                <b className="type-row flex items-center gap-2">
                  {call(n)}
                  {night.some((m) => m.kind === "elimination" && !ended(m) && !finalist(m)) && <Tag tone="live">Out</Tag>}
                </b>
                <span className="type-small line-clamp-2 block text-muted-foreground">
                  {night.slice(0, 3).map((m) => m.label).join(" · ")}
                  {night.length > 3 ? ` · ${night.length - 3} more` : ""}
                </span>
                <RowNews s={night.map((m) => said[m.key]).find((s) => s && (!s.about || s.about === n))} name={call(n)} />
              </span>
              {game && <b className="type-num w-14 flex-none text-right text-num">{signed(nightOf(game, ep, n))}</b>}
              <ChevronDown className={`size-4 flex-none text-muted-foreground transition-transform ${open === n ? "rotate-180" : ""}`} aria-hidden />
            </button>
            {open === n && (
              <div data-person-night className="mb-3 rounded-[4px] bg-card px-3">
                {night.map((m, k) => (
                  <button key={m.key} type="button" data-moment={m.key} onClick={() => onOpen(m)} className={`nd-press flex min-h-12 w-full items-center gap-3 py-1.5 text-left ${k ? "border-t border-border" : ""}`}>
                    <span className="type-row min-w-0 flex-1 font-medium">{m.label}</span>
                    {game && <b className="type-num flex-none text-num-row">{signed(sum(pointsFor(m, game, n, ctx.facts)))}</b>}
                    <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </section>
  ));
}

// ---------- the foot: what else today's page holds ----------

function FootRow({ icon: Icon, end, children, ...rest }: { icon: typeof Play; end?: string; children: ReactNode } & ComponentProps<"button">) {
  return (
    <button type="button" {...rest} className="nd-press flex min-h-[52px] w-full items-center gap-3 border-b border-border text-left last:border-b-0">
      <Icon className="size-5 flex-none text-muted-foreground" aria-hidden />
      <b className="type-row flex-1">{children}</b>
      {end && <span className="type-num text-num-row">{end}</span>}
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

function Foot({ ctx, ep }: { ctx: Ctx; ep: number }) {
  const { said, added } = useSaid();
  const openReveal = useOpenReveal();
  const changes = Object.entries(said).filter(([k, s]) => s.state && (k.startsWith(`${ep}:`) || added.some((a) => a.key === k && a.ep === ep))).length;
  return (
    <section data-foot className="mx-4 mt-8 rounded-[4px] bg-card px-3.5">
      {changes > 0 && <FootRow icon={History} end={String(changes)}>Changes to this episode</FootRow>}
      {ctx.game && (
        <NavLink href={paths.game(ctx.seasonId, ctx.game.id, ep)} className="nd-press flex min-h-[52px] items-center gap-3 border-b border-border">
          <CalendarDays className="size-5 flex-none text-muted-foreground" aria-hidden />
          <b className="type-row flex-1">Your games that night</b>
          <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
        </NavLink>
      )}
      <FootRow icon={Play} onClick={() => openReveal(ep, { replay: true })}>Replay the reveal</FootRow>
      <FootRow icon={RotateCcw} onClick={() => openEpisodeAsk(ep, { again: true })}>Check the whole episode again</FootRow>
    </section>
  );
}
