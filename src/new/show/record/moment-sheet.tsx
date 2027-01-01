"use client";

// One moment, opened (docs/PLAN-episodes-tab.md part 2; the design: docs/design-round/episodes-shape.md, "The opened moment"): who and what, who
// says so, what it was worth, then what's wrong with it: the wrong person, something else, someone else too, or it didn't happen; or a second
// opinion. Every fix says who it moves before it's sent. Whoever runs the season can settle one by hand, over the check too, or change it only
// in a game of theirs. Steps share one sheet, and Back keeps the choice.
import { useState, type ReactNode } from "react";
import { ArrowRight, ChartColumn, ChevronRight, Gavel, Plus, Search, Tag as TagIcon, Trash2, UserRound, UsersRound } from "lucide-react";
import { m, useReducedMotion } from "@/new/ui/motion";
import { stagesOf } from "@/lib/game/score-stages";
import { saysLess } from "@/lib/stats/plain";
import { backstage, flagResult, refusal, resultFixes, useAfterFix, useAfterResults, useFixOutcome, type FixBody, type FixView, type OpinionView, type Outcome as Moved } from "../../data";
import { useNav } from "../../nav";
import { paths } from "../../routes";
import { useMe } from "../../session";
import { Avatar } from "../../ui/bars";
import { BusyBits, useAction } from "../../ui/busy";
import { FitName } from "../../ui/fit-line";
import { Btn } from "../../ui/parts";
import { Sheet } from "../../ui/sheet";
import { toast } from "../../ui/toast";
import { useEvery } from "../every/page";
import { first } from "../moves";
import { EASE } from "../tonight/motion";
import { askedBy, AskChatGpt, StateTag, Struck, TakeBack, useFixing } from "./fixing";
import { anotherFix, checkFix, keptOf, labelOf, momentFix, movedWords, newsOf, personFix, placeWords, removeFix, saysOf, storedIn, type Fix } from "./fixes";
import { eventOf, listed, partName, signed, sitesOf, whoOf, worthOf, type Moment, type Unit } from "./moments";
import { Pic, Plate, UnitPic, type Ctx } from "./pieces";
import { Door, WhoSaysSo } from "./sheets";
import { useSay } from "../say";

// ---------- what a fix does ----------

export const bodyOf = (ep: number, fix: Pick<Fix, "verb" | "type" | "takes" | "puts" | "from" | "to">, more: Partial<FixBody> = {}): FixBody => ({
  episode: ep,
  verb: fix.verb,
  about: { type: fix.type, names: [...new Set([...fix.from, ...fix.to].flatMap((u) => u.people))] },
  takes: fix.takes,
  puts: fix.puts,
  ...more,
});

/** Who a change moves, a line a game and a column a person, you first. `error`: why it isn't known, in the server's own words where it won't have it. */
export function Moves({ w, error, head, none, places }: { w: Moved | undefined; error?: unknown; head: string; none: string; places?: boolean }) {
  const [every, setEvery] = useState(false);
  const who = [...new Map((w?.games ?? []).flatMap((g) => g.players).map((p) => [`${p.you}|${p.name}`, p])).values()].sort((a, b) => Number(b.you) - Number(a.you));
  // Four columns fit beside the game's name at 390; past that, whoever's left is counted, and a tap has them in rows of their own.
  const lots = who.length > 4;
  const runs = every ? Array.from({ length: Math.ceil(who.length / 4) }, (_, i) => who.slice(i * 4, i * 4 + 4)) : [who.slice(0, lots ? 3 : 4)];
  const more = who.length - runs.flat().length;
  const no = refusal(error);
  if (no) return <p data-refused role="alert" className="type-row">{no}</p>;
  return (
    <div data-moves>
      <h3 className="type-label pb-1.5 text-muted-foreground">{head}</h3>
      {error ? (
        <p className="type-row font-normal text-muted-foreground">Couldn’t work it out{(error as { status?: number }).status ? "" : ". Check your connection"}</p>
      ) : !w ? (
        <div aria-busy className="h-[60px] rounded-[3px] bg-secondary/60" />
      ) : !w.games.length ? (
        <p className="type-row font-normal text-muted-foreground">{w.places.length ? placeWords(w) : none}</p>
      ) : (
        runs.map((cols, at) => (
        <table key={at} className={`w-full table-fixed border-separate border-spacing-0 ${at ? "mt-3" : ""}`}>
          <thead>
            <tr>
              <th className="w-[84px] p-0" />
              {cols.map((p) => (
                <th key={p.name} className={`p-0 pb-1 pl-1 text-right align-bottom text-detail ${p.you ? "font-extrabold" : "font-semibold text-muted-foreground"}`}>
                  <span className="block">
                    <FitName px={13} least={10}>{p.you ? "You" : first(p.name)}</FitName>
                  </span>
                </th>
              ))}
              {more > 0 && (
                <th className="p-0 text-right">
                  <button type="button" data-moves-more onClick={() => setEvery(true)} className="nd-press -mb-1 -mr-2 -mt-4 min-h-11 px-2 text-detail font-semibold underline decoration-input underline-offset-4">
                    {more} more
                  </button>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {w.games.map((g) => (
              <tr key={g.id}>
                <th scope="row" className="type-small h-10 border-t border-border p-0 text-left font-normal leading-tight text-muted-foreground">{g.name}</th>
                {cols.map((p) => {
                  const d = g.players.find((x) => x.name === p.name && x.you === p.you)?.delta;
                  return (
                    <td key={p.name} className="type-num border-t border-border p-0 text-right text-body">
                      {d ? signed(d) : <i aria-label="no change" className="mr-1 inline-block size-[3px] rounded-full bg-muted-foreground/60 align-middle" />}
                    </td>
                  );
                })}
                {more > 0 && <td aria-hidden className="border-t border-border p-0" />}
              </tr>
            ))}
          </tbody>
        </table>
        ))
      )}
      {places && w && w.games.length > 0 && (
        <p data-places className="type-row mt-2.5">
          {placeWords(w)}
        </p>
      )}
      {!!w?.also.length && <p className="type-small mt-1.5 text-muted-foreground">{listed(w.also, 3)} may change too</p>}
    </div>
  );
}

/** What a moment was worth, a row for each of your games that scores by moments: they're known before the numbers are, so nothing under it moves
 *  when those come in. */
function Worths({ w, failed, games, own, nobody }: { w: Moved | undefined; failed?: boolean; games: { id: string; name: string }[]; /** What it scores in the game this page reads, whoever had them. */ own: { id: string; each: number } | null; nobody: string }) {
  const who = [...new Map((w?.games ?? []).flatMap((g) => g.players).map((p) => [`${p.you}|${p.name}`, p])).values()].sort((a, b) => Number(b.you) - Number(a.you));
  return (
    <div data-moves data-worths={games.length}>
      <h3 className="type-label pb-1.5 text-muted-foreground">What it was worth</h3>
      <ul>
        {games.map((g, i) => {
          const at = w?.games.find((x) => x.id === g.id);
          const [each, had] = [own?.id === g.id ? own.each : 0, who.filter((p) => at?.players.some((x) => x.name === p.name && x.you === p.you))];
          return (
            <li key={g.id} data-worth-game={g.name} className={`flex min-h-9 items-center gap-3 py-1 ${i ? "border-t border-border" : ""}`}>
              <span className="type-small w-[92px] flex-none leading-tight text-muted-foreground">{g.name}</span>
              {failed ? (
                <span className="type-row min-w-0 flex-1 text-right font-normal text-muted-foreground">Couldn’t work it out</span>
              ) : !w ? (
                <span aria-busy className="ml-auto h-4 w-24 rounded-[2px] bg-secondary/60" />
              ) : had.length ? (
                <span className="flex min-w-0 flex-1 flex-wrap justify-end gap-x-3.5">
                  {had.slice(0, had.length > 3 ? 2 : 3).map((p) => (
                    <span key={p.name} className="flex items-baseline gap-1.5">
                      <span className={`text-detail ${p.you ? "font-extrabold" : "font-semibold text-muted-foreground"}`}>{p.you ? "You" : first(p.name)}</span>
                      <b className="type-num flex-none text-body">{signed(at!.players.find((x) => x.name === p.name && x.you === p.you)!.delta)}</b>
                    </span>
                  ))}
                  {had.length > 3 && <span className="flex-none text-detail font-semibold text-muted-foreground">{had.length - 2} more</span>}
                </span>
              ) : (
                <span className="type-row min-w-0 flex-1 text-right font-normal text-muted-foreground">{each ? <><b className="type-num text-body text-foreground">{signed(each)}</b>, but {nobody}</> : nobody[0].toUpperCase() + nobody.slice(1)}</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** A row's faces, up to three (a tribe as its field). */
export function Faces({ units, ctx, size = 44, on = "var(--card)" }: { units: Unit[]; ctx: Ctx; size?: number; on?: string }) {
  return (
    <span className="flex flex-none" aria-hidden>
      {units.slice(0, 3).map((u, i) => (
        <span key={u.name} className="rounded-[2px]" style={i ? { marginLeft: u.group ? 4 : -size * 0.3, boxShadow: u.group ? undefined : `0 0 0 2px ${on}` } : undefined}>
          <UnitPic u={u} ctx={ctx} size={size} />
        </span>
      ))}
    </span>
  );
}

const outcomeTitle = (x: Fix, ctx: Ctx) =>
  !x.puts.length ? `Take this off ${whoOf(x.from, ctx.call)}?` : x.verb === "another" || x.verb === "add" ? `Add ${whoOf(x.to, ctx.call)}?` : x.verb === "person" ? `${whoOf(x.to, ctx.call)}, not ${whoOf(x.from, ctx.call)}?` : "It was this instead?";

/** The outcome: the old face, an arrow, the new face, the numbers it turns and who it moves; then Send, the sheet's one yellow. */
export function Outcome({ ctx, fix, only, extra, faces = true, onFix, onDone }: { ctx: Ctx; fix: Fix; only?: { id: string; name: string }[] | null; extra?: { link?: string }; /** Add says who and what itself. */ faces?: boolean; onFix: (f: Fix) => void; onDone: () => void }) {
  const { call, ep } = ctx;
  const calm = useReducedMotion();
  const refresh = useAfterResults();
  const stands = useAfterFix();
  const body = bodyOf(ep, fix, { ...(only ? { only: only.map((g) => g.id) } : {}) });
  const tried = useFixOutcome(ctx.seasonId, ctx.couchId, body);
  const w = tried.data;
  const hand = ctx.fix?.hand ?? null;
  const setOn = useFixing((s) => s.setOn);
  const done = async (words?: string) => {
    setOn(false);
    // The sheet closes onto where it stands; the numbers move after, where they can be seen (landing.ts).
    await stands();
    onDone();
    void refresh();
    if (words) toast(words);
  };
  const send = async (byHand: boolean) => {
    const r = await resultFixes.send(ctx.seasonId, ctx.couchId, { ...body, ...extra, ...(byHand ? { hand: true } : {}) });
    // Fixed for everyone, the page says so itself as the number moves.
    await done(byHand ? (hand === "everyone" ? undefined : "Fixed in your games") : r.joined ? "Someone asked about this too. It’s being checked" : undefined);
  };
  const here = async () => {
    const r = await resultFixes.here(ctx.seasonId, ctx.couchId, body);
    await done();
    toast(`Changed in ${listed(only!.map((g) => g.name))}`, {
      undo: async () => {
        await backstage.undo(ctx.seasonId, ctx.couchId!, r.batch);
        await refresh();
      },
    });
  };
  const rise = calm ? {} : { initial: { x: 18, opacity: 0.4 }, animate: { x: 0, opacity: 1 }, transition: { duration: 0.28, ease: EASE } };
  const face = (us: Unit[], o: { gone?: boolean; quiet?: boolean } = {}) => (
    <span className={`flex min-w-0 flex-col items-center gap-1.5 text-center ${o.gone || o.quiet ? "opacity-55" : ""}`}>
      <span className="flex gap-1">{us.slice(0, 3).map((u) => <UnitPic key={u.name} u={u} ctx={ctx} size={us.length > 2 ? 64 : 84} />)}</span>
      <b className={`type-row max-w-[150px] [overflow-wrap:anywhere] ${o.gone ? "text-muted-foreground line-through decoration-1" : ""}`}>{whoOf(us, call)}</b>
    </span>
  );
  const names = [...new Set([...fix.takes, ...fix.puts].map((c) => call(c.name)))];
  // Their night's number turns and nobody's does: nobody had them. Else it's nothing the games score.
  const nobody = !!ctx.rec.game && !!w?.turns.length;
  return (
    <div data-outcome={fix.verb} className="flex flex-col gap-4 pt-1">
      {faces && (
      <div className="flex items-start justify-center gap-4 py-2">
        {fix.verb === "remove" || fix.verb === "moment" ? (
          face(fix.from)
        ) : fix.verb === "another" ? (
          <>
            {face(fix.from, { quiet: true })}
            <Plus className="mt-6 size-6 flex-none text-muted-foreground" aria-label="and" />
            <m.span {...rise}>{face(fix.to)}</m.span>
          </>
        ) : (
          <>
            {face(fix.from, { gone: true })}
            <ArrowRight className="mt-6 size-6 flex-none text-muted-foreground" aria-label="becomes" />
            <m.span {...rise}>{face(fix.to)}</m.span>
          </>
        )}
      </div>
      )}
      {!!w?.turns.length && (
        <p data-turns className="-mt-1 flex flex-wrap justify-center gap-x-5 gap-y-1">
          {w.turns.map((t) => (
            <span key={t.name} className="flex items-baseline gap-1.5">
              <span className="type-small text-muted-foreground">{call(t.name)}{w.turns.length < 2 && ctx.rec.game && ` in ${ctx.rec.game.name}`}</span>
              <span className="type-num text-num text-muted-foreground line-through decoration-1">{signed(t.was)}</span>
              <span className="type-num text-num-lead">{signed(t.now)}</span>
            </span>
          ))}
        </p>
      )}
      {(fix.verb === "moment" || fix.verb === "remove") && (
        <p className="-mt-3 flex flex-col items-center gap-1 text-center type-row">
          <span className="text-muted-foreground line-through decoration-1">{fix.label}</span>
          {fix.toLabel && (
            <span>
              {fix.toLabel}
              {fix.stays && <span className="font-normal text-muted-foreground"> · stays</span>}
            </span>
          )}
        </p>
      )}
      {fix.twins ? (
        <Offer attr="twins" onClick={() => onFix(fix.twins!.with())} lead={<Faces units={fix.twins.units} ctx={ctx} on="var(--secondary)" />} title={`${whoOf(fix.twins.units, call)} too?`} small="Also down for both that night" yes="Yes" />
      ) : (
        fix.linked && <Offer attr="linked" onClick={() => onFix(fix.linked!.with())} title={`Take this off ${listed(fix.linked.names.map(call))} too?`} small={fix.linked.label} yes="Take it off" />
      )}
      <Moves w={w} error={tried.error} head={only ? "What changes" : "If it checks out"} none={`${nobody ? `Nobody had ${listed(names)}, so no` : "No"} game changes`} places />
      {refusal(tried.error) ? null : only ? (
        <Btn wide tone="must" data-change-here action={here}>
          Change it in {listed(only.map((g) => g.name))}
        </Btn>
      ) : (
        <div className="flex flex-col gap-1">
          <Btn wide tone="must" data-send-fix action={() => send(false)}>
            Send it to be checked
          </Btn>
          {hand && (
            <Quiet attr="by-hand" run={() => send(true)}>
              {hand === "everyone" ? "Fix it now, without a check" : "Fix it in your games now"}
            </Quiet>
          )}
          {hand === "couch" && <p className="type-small -mt-1 text-center text-muted-foreground">For everyone in your games. Other couches’ games wait for the check</p>}
        </div>
      )}
    </div>
  );
}

function Offer({ attr, lead, title, small, yes, onClick }: { attr: string; lead?: ReactNode; title: string; small: string; /** What a tap does, in the offer's own words. */ yes: string; onClick: () => void }) {
  return (
    <button type="button" {...{ [`data-${attr}`]: true }} onClick={onClick} className={`nd-press flex min-h-[60px] items-center gap-3 rounded-[4px] bg-secondary pr-2 text-left ${lead ? "pl-2" : "pl-3.5"}`}>
      {lead}
      <span className="min-w-0 flex-1 py-2">
        <b className="type-row block">{title}</b>
        <small className="type-small block text-muted-foreground">{small}</small>
      </span>
      <span className="type-row mr-2 max-w-[110px] flex-none text-right font-bold underline decoration-input underline-offset-4">{yes}</span>
    </button>
  );
}

/** A quiet way on under the yellow, that waits for its answer. */
function Quiet({ attr, run: act, flush, children }: { attr: string; run: () => Promise<unknown>; /** In a row of them, at its edge. */ flush?: boolean; children: ReactNode }) {
  const { state, run, id } = useAction();
  return (
    <button type="button" {...{ [`data-${attr}`]: true }} aria-busy={state === "busy" || undefined} onClick={() => void run(act)} className={`nd-press relative min-h-11 self-center text-row ${flush ? "" : "px-3"} font-bold underline decoration-input underline-offset-4 ${state === "idle" ? "" : "nd-held"}`}>
      <BusyBits state={state} id={id} />
      {children}
    </button>
  );
}

// ---------- picking ----------

/** Tribes first, then everyone in it that night, four across: one tap goes on. */
export function PickWho({ ctx, groups, except, onPick }: { ctx: Ctx; groups: boolean; except: string[]; onPick: (u: Unit) => void }) {
  const { sc, call } = ctx;
  const no = new Set(except);
  return (
    <div data-pick-who className="flex flex-col gap-4">
      {groups && sc.groups.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {sc.groups.filter((g) => !no.has(g.name)).map((g) => {
            const u = { name: g.name, group: true, people: sc.cast.filter((c) => c.group === g.name).map((c) => c.name) };
            return (
              <button key={g.name} type="button" data-who={g.name} onClick={() => onPick(u)} className="nd-press flex min-h-14 items-center gap-2.5 rounded-[3px] bg-secondary py-1.5 pl-1.5 pr-4 text-left">
                <UnitPic u={u} ctx={ctx} size={44} />
                <b className="type-row">All of {g.name}</b>
              </button>
            );
          })}
        </div>
      )}
      <div className="grid grid-cols-4 gap-x-2 gap-y-3">
        {sc.cast.filter((c) => !no.has(c.name)).map((c) => (
          <button key={c.name} type="button" data-who={c.name} onClick={() => onPick({ name: c.name, group: false, people: [c.name] })} className="nd-press flex min-w-0 flex-col items-center gap-1">
            <Pic name={c.name} ctx={ctx} size={80} />
            <span className="w-full text-center text-detail font-semibold">
              <FitName px={13}>{call(c.name)}</FitName>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** What it really was. A way out's others, a new tribe's others, else every moment the show has by its part, their own other ones that night
 *  first (`also`): one thing written down twice is the usual mistake. `exits`: the ways out too, last (Add). */
export function PickMoment({ ctx, kind = "event", except, also = [], exits, onPick, onNone }: { ctx: Ctx; kind?: Moment["kind"]; except: string; exits?: boolean; also?: { type: string; label: string }[]; onPick: (type: string, label: string) => void; onNone?: () => void }) {
  const { sc } = ctx;
  // A way out has a moment of its own ("Quit"), and leaving is what's put in: it's listed with how they left.
  const rowsOf = (moments: string[]) =>
    moments.filter((m) => !sc.waysOut.includes(m)).map((moment) => {
      const type = sc.events[moment] ?? moment;
      return { type, label: eventOf(sc, type).label };
    });
  const theirs = new Set(also.map((r) => r.type));
  const parts =
    kind === "elimination"
      ? [{ name: "", rows: sc.waysOut.map((w) => ({ type: `out:${sc.labels[w] ?? w}`, label: sc.labels[w] ?? w })) }]
      : kind === "group"
        ? [{ name: "", rows: sc.groups.map((g) => ({ type: `group:${g.name}`, label: g.name })) }]
        : [
            { name: "Also down for them that night", rows: also },
            ...stagesOf(sc).map((s) => ({ name: partName(s.segName), rows: (sc.shapes.segments.find((g) => g.id === s.id)?.entries ?? []).flatMap((e) => rowsOf(e.moments)) })),
            { name: "Along the way", rows: sc.shapes.anyTime.flatMap((e) => rowsOf(e.moments)) },
            { name: "How they left", rows: exits ? sc.waysOut.map((w) => ({ type: `out:${sc.labels[w] ?? w}`, label: sc.labels[w] ?? w })) : [] },
          ];
  return (
    <div data-pick-moment className="flex flex-col gap-4">
      {parts.map((p) => {
        const rows = p.rows.filter((r, i) => r.type.toLowerCase() !== except.toLowerCase() && (p.rows === also || !theirs.has(r.type)) && p.rows.findIndex((x) => x.label === r.label) === i);
        return rows.length ? (
          <section key={p.name || "all"}>
            {p.name && <h3 className="type-label pb-1 text-muted-foreground">{p.name}</h3>}
            {rows.map((r, i) => (
              <button key={r.type} type="button" data-moment-to={r.type} onClick={() => onPick(r.type, r.label)} className={`nd-press type-row flex min-h-12 w-full items-center py-1.5 text-left ${i ? "border-t border-border" : ""}`}>
                {r.label}
              </button>
            ))}
          </section>
        ) : null;
      })}
      {onNone && (
        <button type="button" data-none onClick={onNone} className="nd-press type-row flex min-h-12 w-full items-center border-t border-border text-left text-muted-foreground">
          It isn’t here
        </button>
      )}
    </div>
  );
}

/** Which of several it's about (Toka or Dina, Devin or Jelly); `all`: or the whole of it. */
function PickUnit({ units, ctx, all, onPick }: { units: Unit[]; ctx: Ctx; all?: boolean; onPick: (us: Unit[]) => void }) {
  return (
    <div data-pick-unit className="flex flex-col">
      {all && (
        <button type="button" data-unit="all" onClick={() => onPick(units)} className="nd-press type-row flex min-h-[72px] items-center gap-3 text-left">
          <Faces units={units} ctx={ctx} size={56} />
          <b>{units.length === 2 ? "Both" : "All of them"}</b>
        </button>
      )}
      {units.map((u, i) => (
        <button key={u.name} type="button" data-unit={u.name} onClick={() => onPick([u])} className={`nd-press type-row flex min-h-[72px] items-center gap-3 text-left ${i || all ? "border-t border-border" : ""}`}>
          <UnitPic u={u} ctx={ctx} size={56} />
          <b>{u.group ? u.name : ctx.call(u.name)}</b>
        </button>
      ))}
    </div>
  );
}

/** What the show's moments can't say, in words, with a page that shows it: for whoever runs the site to read. */
export function NoteForm({ ctx, about, start = "", onDone }: { ctx: Ctx; about?: { decisionId?: string; who: string }; start?: string; onDone: () => void }) {
  const [note, setNote] = useState(start);
  const [link, setLink] = useState("");
  const refresh = useAfterResults();
  const send = async () => {
    const said = about ? `${about.who}: ${note.trim()}` : note.trim();
    // A result only a game has is no result of the season's: said as something missing.
    await flagResult(ctx.seasonId, ctx.couchId, { episode: ctx.ep, ...(about?.decisionId && !about.decisionId.startsWith("own:") ? { decisionId: about.decisionId, reason: "other" as const } : { reason: "missing" as const }), note: said, link: link.trim() || undefined });
    await refresh();
    onDone();
    toast("Sent. Nothing changes until it’s read");
  };
  return (
    <div data-note-form className="flex flex-col gap-3 pt-1">
      <label className="flex flex-col gap-1.5">
        <span className="type-label text-muted-foreground">In your words</span>
        <textarea data-note value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={400} className="resize-none rounded-[4px] bg-background p-3 text-body outline-1 -outline-offset-1 outline-edge focus:outline-foreground" />
      </label>
      <LinkField value={link} onChange={setLink} />
      <Btn wide tone="must" data-send-note disabled={!note.trim() || (!!link.trim() && !/^https?:\/\//i.test(link.trim()))} action={send}>
        Send
      </Btn>
      <p className="type-small text-center text-muted-foreground">Someone who runs the site reads it</p>
    </div>
  );
}
export function LinkField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const off = !!value.trim() && !/^https?:\/\//i.test(value.trim());
  return (
    <label className="flex flex-col gap-1.5">
      <span className="type-label text-muted-foreground">A page that shows it, if you have one</span>
      <input data-link type="url" inputMode="url" value={value} onChange={(e) => onChange(e.target.value)} placeholder="Paste a link" aria-invalid={off || undefined} className="h-12 rounded-[4px] bg-background px-3 text-body outline-1 -outline-offset-1 outline-edge placeholder:text-muted-foreground focus:outline-foreground" />
      {off && <span role="alert" className="type-small">A link starts with https://</span>}
    </label>
  );
}

// ---------- the opened moment ----------

type Step =
  | { k: "main" }
  | { k: "where" }
  | { k: "choose" }
  | { k: "unit"; verb: "person" | "remove" | "moment" }
  | { k: "who"; out: Unit[]; verb: "person" | "another" }
  | { k: "what"; units: Unit[] }
  | { k: "note"; units: Unit[] }
  | { k: "outcome"; fix: Fix }
  | { k: "ask" };

/** One moment. `who`: opened from one person's night, so it's about them and nothing asks which one. */
export function MomentSheet({ ctx, moment: mo, who, asked: askedAt, onBack, onNight, onClose }: { ctx: Ctx; moment: Moment; who?: string; asked?: OpinionView | null; onBack?: () => void; /** To someone's whole night, from a moment opened on the page. */ onNight?: (name: string) => void; onClose: () => void }) {
  const say = useSay();
  const { sc, show, call, facts } = ctx;
  const me = useMe();
  const nav = useNav();
  const setFixing = useFixing((s) => s.setOn);
  const ro = !!show.readOnly;
  const [steps, setSteps] = useState<Step[]>([{ k: "main" }]);
  const step = steps[steps.length - 1];
  const go = (s: Step) => setSteps((x) => [...x, s]);
  const swap = (s: Step) => setSteps((x) => [...x.slice(0, -1), s]);
  const [only, setOnly] = useState<{ id: string; name: string }[] | null>(null);

  const f = newsOf(ctx.fixes, mo);
  const mine = who ? mo.units.filter((u) => u.people.includes(who) && !u.group) : [];
  const units = mine.length ? mine : mo.units;
  /** The one it's about, when that's known already. */
  const one = units.length === 1 ? units : null;
  // As it stands now: answered, it reads with the others.
  const asked = askedAt && (ctx.fix?.opinions ?? []).find((o) => o.id === askedAt.id && !o.answer);
  const said = (ctx.fix?.opinions ?? []).filter((o) => o.ep === mo.ep && o.type === mo.type && mo.units.some((u) => u.name === o.name || u.people.includes(o.name)) && !(asked && o.id === asked.id));
  const no = said.find((o) => o.answer === "no");
  const checking = f?.state === "checking";

  // One only a game has, or that it leaves out: whoever runs that game changes it there.
  const gameOnly = mo.facts.some((x) => x.only) ? ctx.rec.game : null;
  const runs = ctx.fix?.runs ?? [];
  const runsIt = !!gameOnly && runs.some((g) => g.id === gameOnly.id);
  const outIn = mo.facts.find((x) => x.outIn) && ctx.rec.game && runs.some((g) => g.id === ctx.rec.game!.id) ? ctx.rec.game : null;
  const where = gameOnly && runsIt ? [{ id: gameOnly.id, name: gameOnly.name }] : only;

  const worth = useFixOutcome(ctx.seasonId, ctx.couchId, !ro && mo.kind === "event" && ctx.rec.game && !gameOnly && step.k === "main" ? bodyOf(ctx.ep, removeFix(mo, units, [], sc)) : null);
  const value = worth.data && { ...worth.data, places: [], also: [], games: worth.data.games.map((g) => ({ ...g, players: g.players.map((p) => ({ ...p, delta: -p.delta })) })) };

  // Everyone's of it, all season: its own page under Castaways, by episode, on whoever this is about. Read as the sheet opens, so the page is
  // there on the tap; the door goes only for one the season's stats don't list.
  const every = useEvery(ctx.seasonId, show, mo.kind === "event").ctx;
  const listedStat = mo.kind === "event" && (!every || !!every.book.statOf(mo.type));
  const about = one && !one[0].group ? one[0].name : null;

  const tribe = mo.units.every((u) => u.group);
  // Its groups by the show's own word for one ("tribe", "team").
  const group = sc.words?.group ?? "group";
  const byGroups = !!sc.groups.length && (mo.units.some((u) => u.group) || eventOf(sc, mo.type).entry?.type === "group");
  const outcome = (fix: Fix) => go({ k: "outcome", fix });
  const names = whoOf(units, call, 3);
  const titles: Record<Step["k"], string> = {
    main: mo.label,
    where: "In which game?",
    choose: mo.label,
    unit: "Which one?",
    who: step.k === "who" && step.verb === "another" ? "Who else?" : "Who was it?",
    what: "What was it?",
    note: "What happened?",
    outcome: step.k === "outcome" ? outcomeTitle(step.fix, ctx) : "",
    ask: "A second opinion",
  };
  const sub = step.k === "main" ? `${say.Ep(mo.ep)}` : step.k === "outcome" ? mo.label : step.k === "where" || step.k === "choose" ? names : `${step.k === "what" || step.k === "note" ? whoOf(step.units, call) : names} · ${mo.label}`;
  const back = steps.length > 1 ? { label: "Back", onClick: () => { if (step.k === "choose" || step.k === "where") setOnly(null); setSteps((x) => x.slice(0, -1)); } } : onBack ? { label: "Back", onClick: onBack } : undefined;
  const typesOf = (n: string) => [...new Set(facts.filter((x) => x.ep === mo.ep && x.name === n && x.kind === "event").map((x) => x.type))];
  const choices = (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[4px] bg-border">
      <Choice icon={UserRound} label={tribe ? `Wrong ${group}` : "Wrong person"} attr="person" onClick={() => go(one ? { k: "who", out: one, verb: "person" } : { k: "unit", verb: "person" })} />
      <Choice icon={TagIcon} label={mo.kind === "group" ? `Another ${group}` : "It was something else"} attr="moment" onClick={() => go(one ? { k: "what", units: one } : { k: "unit", verb: "moment" })} />
      <Choice icon={UsersRound} label={tribe ? `Another ${group} too` : "Someone else too"} attr="another" onClick={() => go({ k: "who", out: [], verb: "another" })} />
      <Choice icon={Trash2} label="It didn’t happen" attr="remove" onClick={() => (one ? outcome(removeFix(mo, one, facts, sc)) : go({ k: "unit", verb: "remove" }))} />
    </div>
  );
  return (
    <Sheet
      open
      onOpenChange={(o) => {
        if (o) return;
        setFixing(false);
        onClose();
      }}
      title={titles[step.k]}
      subtitle={where && step.k !== "main" && step.k !== "where" ? `Only in ${listed(where.map((g) => g.name))}` : sub}
      back={back}
    >
      <div data-moment-sheet={step.k}>
        {step.k === "main" && (
          <div className="flex flex-col gap-4 pt-1">
            <div className="-mx-4 -mt-2">
              <Plate mo={{ ...mo, units }} ctx={ctx} h={168} still foot={false} />
            </div>
            {/* What its name leaves out, as the show's own rules say it. */}
            {mo.kind === "event" && saysLess(mo.label, eventOf(sc, mo.type).full) && <p data-moment-full className="type-small -mt-2 text-muted-foreground">{eventOf(sc, mo.type).full}</p>}
            {mine.length > 0 && mo.units.length > mine.length && <p className="type-small -mt-2 text-muted-foreground">Also {whoOf(mo.units.filter((u) => !mine.includes(u)), call)}</p>}
            {units.some((u) => u.group) && <p className="type-small -mt-2 text-muted-foreground">{units.flatMap((u) => u.people).map(call).join(", ")}</p>}
            {/* More about it first, whatever's wrong after: their night, where it was opened off the page, and everyone's of it. */}
            <div className="-my-2 flex flex-col empty:hidden">
              {!who && onNight && units.length < 3 && units.every((u) => !u.group) && units.map((u) => (
                <Door key={u.name} icon={UserRound} attr="night" onClick={() => onNight(u.name)}>{`${call(u.name)}’s whole night`}</Door>
              ))}
              {listedStat && (
                <Door icon={ChartColumn} attr="stat" onClick={() => nav.push(paths.stat(ctx.seasonId, mo.type, { who: about, ep: about ? mo.ep : null, by: "episode" }))}>Everyone, all season</Door>
              )}
            </div>
            {asked && <Answer ctx={ctx} o={asked} />}
            {f && <Stands ctx={ctx} f={f} onDone={onClose} />}
            {said.map((o) => (
              <Opinion key={o.id} o={o} q={units.length > 1 ? `${call(o.name)}?` : null} />
            ))}
            {!f && no && !ro && (
              <Btn wide tone="must" data-opinion-fix onClick={() => go({ k: "what", units: mo.units.filter((u) => u.name === no.name || u.people.includes(no.name)) })}>
                Fix it
              </Btn>
            )}
            <WhoSaysSo ctx={ctx} mo={mo} people={units.flatMap((u) => u.people)} />
            {ctx.rec.game && mo.kind === "event" && !ro && !gameOnly && !checking && !!ctx.fix?.scoring.length && <Worths w={value} failed={!!worth.error} games={ctx.fix.scoring} own={{ id: ctx.rec.game.id, each: worthOf(mo, ctx.night, facts) ?? 0 }} nobody={worthOf(mo, ctx.night, facts) ? `nobody had ${names}` : "nothing"} />}
            {!ro && !checking && (gameOnly && !runsIt ? (
              <p className="type-row text-muted-foreground">Whoever runs {gameOnly.name} can change it there</p>
            ) : (
              <>
                <h3 className="type-label -mb-2.5 text-muted-foreground">Not right?</h3>
                {choices}
                {!gameOnly && !no && (
                  <button type="button" data-second onClick={() => go({ k: "ask" })} className="nd-press -mt-1 flex min-h-12 items-center gap-2.5 px-3 text-left">
                    <Search className="size-5 flex-none text-muted-foreground" aria-hidden />
                    <b className="type-row flex-1">Not sure? Ask for a second opinion</b>
                    <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
                  </button>
                )}
                {outIn ? (
                  <CountHere ctx={ctx} mo={mo} units={units} game={{ id: outIn.id, name: outIn.name }} onDone={onClose} />
                ) : (
                  !gameOnly &&
                  runs.length > 0 && (
                    <button
                      type="button"
                      data-only-here
                      onClick={() => {
                        if (runs.length > 1) return go({ k: "where" });
                        setOnly(runs);
                        go({ k: "choose" });
                      }}
                      className="nd-press -mt-2 flex min-h-11 items-center gap-2 px-3 text-left text-body-small font-semibold text-muted-foreground"
                    >
                      <Gavel className="size-4" aria-hidden />
                      <span className="underline decoration-border underline-offset-4">Change it only in {runs.length > 1 ? "one of your games" : runs[0].name}</span>
                    </button>
                  )
                )}
              </>
            ))}
          </div>
        )}
        {step.k === "where" && (
          <div data-where className="flex flex-col pb-2">
            {[...runs.map((g) => [g]), runs].map((games, i) => (
              <button
                key={games.length > 1 ? "all" : games[0].id}
                type="button"
                data-where-game={games.length > 1 ? "all" : games[0].name}
                onClick={() => {
                  setOnly(games);
                  swap({ k: "choose" });
                }}
                className={`nd-press type-row flex min-h-[56px] items-center text-left ${i ? "border-t border-border" : ""}`}
              >
                <span className="flex-1">{games.length > 1 ? "All of them" : games[0].name}</span>
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </button>
            ))}
          </div>
        )}
        {step.k === "choose" && (
          <div className="flex flex-col gap-3 pt-1">
            {choices}
            <p className="type-small text-muted-foreground">Everyone else’s games keep it as it is</p>
          </div>
        )}
        {step.k === "unit" && (
          <PickUnit
            units={units}
            ctx={ctx}
            all={step.verb === "remove"}
            onPick={(us) => (step.verb === "remove" ? outcome(removeFix(mo, us, facts, sc)) : go(step.verb === "moment" ? { k: "what", units: us } : { k: "who", out: us, verb: "person" }))}
          />
        )}
        {step.k === "who" && <PickWho ctx={ctx} groups={byGroups} except={mo.units.flatMap((u) => [u.name, ...u.people])} onPick={(u) => outcome(step.verb === "person" ? personFix(mo, step.out, u) : anotherFix(mo, u))} />}
        {step.k === "what" && (
          <PickMoment
            ctx={ctx}
            kind={mo.kind}
            except={mo.type}
            also={mo.kind === "event" ? typesOf(step.units[0].people[0]).filter((t) => t !== mo.type).map((type) => ({ type, label: labelOf(sc, type) })) : []}
            onPick={(type) => outcome(momentFix(mo, step.units, type, facts, sc))}
            onNone={where ? undefined : () => go({ k: "note", units: step.units })}
          />
        )}
        {step.k === "note" && <NoteForm ctx={ctx} about={{ who: whoOf(step.units, call), decisionId: storedIn(mo, step.units)[0]?.id }} onDone={onClose} />}
        {step.k === "outcome" && <Outcome ctx={ctx} fix={step.fix} only={where} onFix={(fix) => swap({ k: "outcome", fix })} onDone={onClose} />}
        {step.k === "ask" && <SecondOpinion ctx={ctx} mo={mo} units={units} me={me.id} onAsked={() => setSteps([{ k: "main" }])} onClose={onClose} />}
      </div>
    </Sheet>
  );
}

function Choice({ icon: Icon, label, attr, onClick }: { icon: typeof Search; label: string; attr: string; onClick: () => void }) {
  return (
    <button type="button" data-fix={attr} onClick={onClick} className="nd-press flex min-h-[60px] items-center gap-2.5 bg-secondary px-3 text-left">
      <Icon className="size-5 flex-none text-muted-foreground" aria-hidden />
      <b className="type-row leading-tight">{label}</b>
    </button>
  );
}

/** It's in the season's results and ruled out of your game: counted again with everyone's. */
function CountHere({ ctx, mo, units, game, onDone }: { ctx: Ctx; mo: Moment; units: Unit[]; game: { id: string; name: string }; onDone: () => void }) {
  const refresh = useAfterResults();
  return (
    <Quiet
      attr="count-here"
      run={async () => {
        await resultFixes.here(ctx.seasonId, ctx.couchId, { episode: ctx.ep, verb: "add", takes: [], puts: storedIn(mo, units).map(({ name, type }) => ({ name, type })), only: [game.id] });
        await refresh();
        onDone();
        toast(`Counted in ${game.name}`);
      }}
    >
      Count it in {game.name} too
    </Quiet>
  );
}

// ---------- where one stands ----------

/** Where a fix stands: who said what, what the check said, what it moves, and what you can still do about it. */
export function Stands({ ctx, f, onDone }: { ctx: Ctx; f: FixView; onDone: () => void }) {
  const say = useSay();
  const refresh = useAfterResults();
  const stands = useAfterFix();
  const s = saysOf(f, ctx.sc, ctx.call);
  const mine = f.by.some((p) => p.you);
  const hand = ctx.fix?.hand ?? null;
  const sites = sitesOf(f.pages).map((p) => p.name);
  const waiting = f.state === "checking" && !f.asking;
  const preview = useFixOutcome(ctx.seasonId, ctx.couchId, f.state === "checking" && f.verb !== "check" ? { episode: f.ep, verb: f.verb, about: f.about, takes: f.takes, puts: f.puts } : null);
  const reason =
    f.state === "checking"
      ? f.asking
        ? sites.length
          ? `Reading ${listed(sites, 2)}`
          : "Reading the pages that cover it"
        : ctx.fix?.bot
          ? "Our bot will try again. Or ask ChatGPT now: it opens with the question written, and its answer comes back here"
          : "Our bot can’t look right now. ChatGPT can: it opens with the question written, and its answer comes back here"
      : [f.state === "kept" ? keptOf(f, ctx.sc, ctx.call) : settledWords(f), f.why].filter(Boolean).join(". ");
  const overrule = (to: "fixed" | "back", words: string) => async () => {
    // Refused, it was settled again since this was read: how it stands now, under the words that say so.
    const r = await resultFixes.overrule(ctx.seasonId, ctx.couchId, f.id, to).catch(async (e) => (await stands(), Promise.reject(e)));
    await stands();
    onDone();
    void refresh();
    // Fixed for everyone, the page says so itself as the number moves.
    if (!r.everyone || to === "back") toast(r.everyone ? words : "Changed in your games");
  };
  return (
    <div data-stands={f.state} className="rounded-[4px] bg-secondary px-3.5 py-3">
      <StateTag f={f} />
      <p className="type-row mt-2">
        {askedBy(f)}: <span className="font-normal">{s.who}</span> <span className="font-normal"><Struck on={s.struck}>{s.what}</Struck></span>
      </p>
      {reason && <p className="type-row mt-1 font-normal text-muted-foreground">{reason}</p>}
      {f.state !== "checking" && sites.length > 0 && <p className="type-small mt-1 text-muted-foreground">{listed(sites, 3)}</p>}
      {f.state === "fixed" && f.moved && <p className="type-row mt-1 font-normal text-muted-foreground">{movedWords(f.moved, first)}</p>}
      {f.state === "checking" && f.verb !== "check" && !preview.error && (
        <div className="mt-3">
          <Moves w={preview.data} head="If it checks out" none="No game changes" />
        </div>
      )}
      <div className="mt-1 flex flex-wrap items-center gap-x-5 empty:hidden">
        {waiting && <AskChatGpt ctx={ctx} f={f} />}
        {f.state === "checking" && mine && <TakeBack ctx={ctx} f={f} className="min-h-11 text-row decoration-input" onDone={onDone} />}
        {hand && f.verb !== "check" && f.state === "checking" && <Quiet flush attr="settle" run={overrule("fixed", `${say.Ep(f.ep)} fixed`)}>{hand === "everyone" ? "Fix it now" : "Fix it in your games"}</Quiet>}
        {hand && f.verb !== "check" && f.state === "kept" && <Quiet flush attr="overrule" run={overrule("fixed", `${say.Ep(f.ep)} fixed`)}>{hand === "everyone" ? "Fix it anyway" : "Fix it in your games anyway"}</Quiet>}
        {f.later ? (
          <span data-later className="type-row flex min-h-11 items-center font-normal text-muted-foreground">Changed again since</span>
        ) : (
          hand && f.state === "fixed" && <Quiet flush attr="overrule" run={overrule("back", "Put back as it was")}>{hand === "everyone" ? "Put it back" : "Put it back in your games"}</Quiet>
        )}
      </div>
    </div>
  );
}
/** Who settled it, where nothing says why. */
export const settledWords = (f: FixView) =>
  f.state === "back" || f.how === "hand" ? (f.settledBy?.you ? "By hand, by you" : f.settledBy?.name ? `By hand, by ${f.settledBy.name}` : "By hand") : f.how === "link" ? (f.state === "fixed" ? "ChatGPT agreed" : null) : f.state === "fixed" ? "Our bot agreed" : null;

// ---------- a second opinion ----------

function SecondOpinion({ ctx, mo, units, me, onAsked, onClose }: { ctx: Ctx; mo: Moment; units: Unit[]; me: string; onAsked: () => void; onClose: () => void }) {
  const say = useSay();
  const refresh = useAfterResults();
  const setOn = useFixing((s) => s.setOn);
  const about = units[0];
  const others = ctx.show.solo || !ctx.couchId ? [] : (ctx.show.people ?? []).filter((p) => p.userId !== me);
  const again = useAction();
  const check = async () => {
    await resultFixes.send(ctx.seasonId, ctx.couchId, bodyOf(ctx.ep, checkFix(mo, units)));
    setOn(false);
    await refresh();
    onClose();
  };
  return (
    <div className="flex flex-col gap-px pt-1">
      <button
        type="button"
        data-ask-bot
        aria-busy={again.state === "busy" || undefined}
        onClick={() => void again.run(check)}
        className={`nd-press relative flex min-h-[72px] items-center gap-3.5 bg-secondary px-3.5 text-left ${again.state === "idle" ? "" : "nd-held"} ${others.length ? "rounded-t-[4px]" : "rounded-[4px]"}`}
      >
        <BusyBits state={again.state} id={again.id} />
        <span className="grid size-11 flex-none place-items-center rounded-[3px] bg-card">
          <Search className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <b className="type-row block">Check it again</b>
          <small className="type-small block text-muted-foreground">The articles it came from are read again. You’ll see it here</small>
        </span>
      </button>
      {others.length > 0 && (
        <div className="rounded-b-[4px] bg-secondary px-3.5 pb-3.5 pt-3">
          <b className="type-row block">Ask someone</b>
          <small className="type-small block text-muted-foreground">They’re asked right away. Their answer changes nothing by itself</small>
          <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-2">
            {others.map((p) => {
              const n = first(p.name);
              return (
                <AskFace
                  key={p.userId}
                  p={{ id: p.userId, name: n }}
                  // Someone behind can't be asked: the question itself would spoil it.
                  behind={p.seen == null || p.seen < mo.ep ? (p.seen ? `on ${say.ep(p.seen, "short")}` : "not started") : null}
                  ask={async () => {
                    await resultFixes.ask(ctx.seasonId, ctx.couchId, { episode: mo.ep, type: mo.type, name: about.name, of: p.userId });
                    await refresh();
                    onAsked();
                    toast(`Asked ${n}`);
                  }}
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function AskFace({ p, behind, ask }: { p: { id: string; name: string }; behind: string | null; ask: () => Promise<void> }) {
  const { state, run, id } = useAction();
  return (
    <button type="button" data-ask={p.name} disabled={!!behind} aria-busy={state === "busy" || undefined} onClick={() => void run(ask)} className={`nd-press relative flex w-[64px] flex-col items-center gap-1 ${state === "idle" ? "" : "nd-held"}`}>
      <BusyBits state={state} id={id} />
      <span className={behind ? "opacity-40 grayscale" : ""}>
        <Avatar id={p.id} name={p.name} size={48} />
      </span>
      <span className="w-full text-center text-detail font-semibold">
        <FitName px={13} least={10}>{p.name}</FitName>
      </span>
      {behind && <span className="-mt-1 text-badge text-muted-foreground">{behind}</span>}
    </button>
  );
}

/** Someone you asked, or who was asked beside you: their face, and what they said. */
function Opinion({ o, q }: { o: OpinionView; q: string | null }) {
  const says = o.words ?? (o.answer ? { yes: "Yes, that’s right", no: "No, that’s wrong", unsure: "Not sure" }[o.answer] : "No answer yet");
  return (
    <div data-opinion={o.who.name ?? ""} className="flex items-center gap-3">
      <Avatar id={o.who.id ?? ""} name={o.who.name ?? "Someone"} size={44} />
      <span className="min-w-0 flex-1">
        <b className="type-row block">
          {o.answer ? (o.who.you ? "You" : o.who.name) : `Asked ${o.who.you ? "you" : o.who.name}`}
          {q && <span className="font-normal text-muted-foreground"> · {q}</span>}
        </b>
        <span className={`type-row block font-normal leading-snug ${o.answer ? "" : "text-muted-foreground"}`}>{o.words && o.answer === "no" ? `No. ${o.words}` : says}</span>
      </span>
    </div>
  );
}

/** Someone asked you: yes, no or not sure, and a word on it if you like. */
function Answer({ ctx, o }: { ctx: Ctx; o: OpinionView }) {
  const refresh = useAfterResults();
  const [words, setWords] = useState("");
  const answer = (a: "yes" | "no" | "unsure") => async () => {
    await resultFixes.answer(ctx.seasonId, ctx.couchId, o.id, a, words.trim() || undefined);
    await refresh();
    toast(`${o.from.name ?? "They"} can see your answer`);
  };
  return (
    <div data-answer={o.id} className="flex flex-col gap-2.5 rounded-[4px] bg-secondary p-3.5">
      <div className="flex items-center gap-3">
        <Avatar id={o.from.id ?? ""} name={o.from.name ?? "Someone"} size={44} />
        <b className="type-row min-w-0 flex-1">
          {o.from.name} asks: is this right for {ctx.call(o.name)}?
        </b>
      </div>
      {/* Over the answers: one of them sends both. */}
      <input data-say-words value={words} onChange={(e) => setWords(e.target.value)} maxLength={200} placeholder="Say more first, if you like" aria-label="Say more first, if you like" className="h-12 rounded-[4px] bg-background px-3 text-body outline-1 -outline-offset-1 outline-edge placeholder:text-muted-foreground focus:outline-foreground" />
      <div className="grid grid-cols-3 gap-1.5">
        {(["yes", "no", "unsure"] as const).map((a) => (
          <Btn key={a} data-say={a} action={answer(a)} className="!px-1">
            {{ yes: "It’s right", no: "It’s wrong", unsure: "Not sure" }[a]}
          </Btn>
        ))}
      </div>
    </div>
  );
}
