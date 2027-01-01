"use client";

// Add something missing to an episode that's over (docs/PLAN-episodes-tab.md part 2): typed, and read as it's typed by Score it's own reader
// (lib/game/score-read.ts), so "devin won immunity" is a face, a moment and who it moves. A vague word asks which; nobody named asks who;
// what no game keeps can still be told, in words. Opened by the foot, a gap, the Fix bar, or a link (`?page=ep8&add=1`).
import { useEffect, useMemo, useState } from "react";
import { Check } from "lucide-react";
import { bodiesFor, namesAlone, readTyped, type Read, type ReadBody, type ReadChoice } from "@/lib/game/score-read";
import { stagesOf } from "@/lib/game/score-stages";
import { Sheet } from "../../ui/sheet";
import { Btn } from "../../ui/parts";
import { storedIn, type Fix } from "./fixes";
import { useFixing } from "./fixing";
import { eventOf, partsOf, unitsOf, whoOf, type Moment, type Unit } from "./moments";
import { Faces, LinkField, NoteForm, Outcome, PickMoment, PickWho } from "./moment-sheet";
import type { Ctx } from "./pieces";
import type { ScoreIt } from "@/lib/server/score-it";
import { useSay } from "../say";

export function AddSheet({ ctx, seed, type, onClose }: { ctx: Ctx; seed?: string; /** What's known to be missing (a gap's own Add): only who is asked. */ type?: string; onClose: () => void }) {
  const say = useSay();
  const { sc, ep } = ctx;
  const [text, setText] = useState(seed ?? "");
  const [telling, setTelling] = useState(false);
  const stages = useMemo(() => stagesOf(sc), [sc]);
  const [picking, setPicking] = useState(false);
  const reads = useMemo(() => (text.trim() ? readTyped(text, { shapes: sc.shapes, labels: sc.labels, cast: sc.cast, groups: sc.groups, stages, next: null }) : []), [text, sc, stages]);
  const said = reads[0] ?? null;
  // The reader knows someone going home; the show's other ways to leave (a finale's "Lost fire-making") are here by their own words.
  const left = useMemo(() => (!said || said.kind === "note" ? wayIn(text, sc) : null), [said, text, sc]);
  // Only a name so far: what they did is asked next, and they're kept.
  const alone = useMemo(() => (said || left ? null : namesAlone(text, sc)), [said, left, text, sc]);
  const named = said && said.kind !== "who" ? said.people : (alone?.people ?? []);
  const r: Read | null = left
    ? { kind: "sure", people: named, group: null, choice: left, words: text }
    : picking || alone
      ? { kind: "pick", people: named, group: alone?.group ?? null, choices: [], words: text }
      : said;
  // The box takes the keyboard as it opens, before the sheet can see what opened it: that has it back when it closes.
  const [opener] = useState(() => document.activeElement);
  useEffect(
    () => () => {
      setTimeout(() => opener instanceof HTMLElement && opener.isConnected && (document.activeElement ?? document.body) === document.body && opener.focus({ preventScroll: true }), 60);
    },
    [opener]
  );
  const known = type && text === seed ? choiceOf(type, sc) : null;
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={telling ? "What happened?" : "Add something missing"} subtitle={`${say.Ep(ep)}`} tall back={telling ? { label: "Back", onClick: () => setTelling(false) } : undefined}>
      {telling ? (
        <NoteForm ctx={ctx} start={text.trim()} onDone={onClose} />
      ) : (
        <div data-add-sheet className="flex flex-col gap-3">
          <input
            data-add-box
            autoFocus
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setPicking(false);
            }}
            maxLength={160}
            placeholder="Who, and what happened?"
            aria-label="Who, and what happened? It's read as you type"
            enterKeyHint="done"
            autoCorrect="off"
            spellCheck={false}
            className="h-12 w-full flex-none rounded-[4px] bg-background px-3.5 text-body outline-1 -outline-offset-1 outline-edge placeholder:text-muted-foreground focus:outline-foreground"
          />
          {text.trim() && (!r || r.kind === "note") && (
            <div data-read="note" className="flex flex-col gap-2.5 rounded-[4px] bg-secondary px-3 py-3">
              <b className="type-row block">Not one of the things the show counts</b>
              <div className="grid grid-cols-2 gap-2">
                <Btn data-pick-it onClick={() => setPicking(true)}>
                  Pick from a list
                </Btn>
                <Btn data-note-it onClick={() => setTelling(true)}>
                  Tell us instead
                </Btn>
              </div>
            </div>
          )}
          {r && r.kind !== "note" && <ReadIt key={`${r.kind}:${r.words}`} r={r} known={known} list={(picking || !!alone) && !left} ctx={ctx} onDone={onClose} onTell={() => setTelling(true)} />}
        </div>
      )}
    </Sheet>
  );
}

/** A choice, and for a way out which one. */
type Choice = ReadChoice & { way?: string };
const exitOf = (id: string, sc: ScoreIt): Choice => ({ label: sc.labels[id] ?? id, entry: "out", bodies: [], how: { as: "vote" }, way: id });
const plain = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9]+/g, " ").trim();
/** The way out these words say in full ("ori lost fire making"), the longest where two fit. */
function wayIn(text: string, sc: ScoreIt): Choice | null {
  const t = ` ${plain(text)} `;
  const fits = sc.waysOut.filter((w) => plain(sc.labels[w] ?? w) && t.includes(` ${plain(sc.labels[w] ?? w)} `));
  const best = fits.sort((a, b) => (sc.labels[b] ?? b).length - (sc.labels[a] ?? a).length)[0];
  return best ? exitOf(best, sc) : null;
}

/** A kind of moment as the reader's own choice of it. */
function choiceOf(type: string, sc: ScoreIt): Choice | null {
  if (type.startsWith("out:")) {
    const id = sc.waysOut.find((w) => (sc.labels[w] ?? w) === type.slice(4));
    return id ? exitOf(id, sc) : null;
  }
  const { entry, label } = eventOf(sc, type);
  const moment = entry?.moments.find((x) => (sc.events[x] ?? x) === type);
  return entry && moment ? { label, entry: entry.key, bodies: [], how: { moment, as: entry.type === "group" ? "group" : "each" } } : null;
}

/** The kinds of moment a vague word can mean: the reader's own few, then every other the show has that says it ("idol": got one, played one, gave
 *  one away). */
function everyKind(r: Read, sc: ScoreIt): ReadChoice[] {
  const lead = r.kind === "who" || r.kind === "pick" ? r.choices : [];
  if (r.kind !== "who") return lead;
  const said = r.words.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3);
  const more = [...sc.shapes.segments.flatMap((s) => s.entries), ...sc.shapes.anyTime].flatMap((e) =>
    e.moments.flatMap((m): ReadChoice[] => {
      const label = eventOf(sc, sc.events[m] ?? m).label;
      return said.some((w) => label.toLowerCase().includes(w)) && !lead.some((c) => c.label === label) ? [{ label, entry: e.key, bodies: [], how: { moment: m, as: e.type === "group" ? "group" : "each" } }] : [];
    })
  );
  return [...lead, ...more].slice(0, 7);
}

/** One read: sure, it's shown with who it moves; a vague one asks which, then who with their faces. */
function ReadIt({ r, known, list, ctx, onDone, onTell }: { r: Exclude<Read, { kind: "note" }>; known?: Choice | null; /** Straight to everything the show counts. */ list?: boolean; ctx: Ctx; onDone: () => void; onTell: () => void }) {
  const { sc, call, ep, facts } = ctx;
  const [chosen, setChosen] = useState<Choice | null>(known ?? (r.kind === "sure" ? r.choice : null));
  const [who, setWho] = useState<string[]>(r.kind === "who" ? [] : r.people);
  const [replace, setReplace] = useState<boolean | null>(null);
  const [any, setAny] = useState(!!list);
  const [link, setLink] = useState("");
  const choices = useMemo(() => everyKind(r, sc), [r, sc]);
  const group = r.kind === "who" ? null : r.group;
  const [swapped, setSwapped] = useState<Fix | null>(null);

  const body: ReadBody | undefined = chosen ? bodiesFor(chosen.entry, chosen.how, who, group, 1)[0] : undefined;
  const entry = chosen ? [...sc.shapes.segments.flatMap((s) => s.entries), ...sc.shapes.anyTime].find((e) => e.key === chosen.entry) : undefined;
  // Leaving, whichever way it was read: a vote's own, or a way out by its name ("mike quit").
  const way = body?.out ? (chosen?.way ?? body.way ?? body.moment ?? entry?.wayOut?.[0] ?? sc.waysOut[0]) : body?.moment && sc.waysOut.includes(body.moment) ? body.moment : null;
  const tonight: Moment[] = useMemo(() => partsOf(facts, ep, sc).flatMap((p) => p.moments), [facts, ep, sc]);
  const read = way ? `out:${sc.labels[way] ?? way}` : body?.moment ? (sc.events[body.moment] ?? body.moment) : null;
  // The rulebook may have two of a kind under one name (Immunity as a tribe, and alone): the one that's down for tonight is meant.
  const type = read && !way ? (tonight.find((x) => x.type !== read && eventOf(sc, x.type).outcome && eventOf(sc, x.type).label === eventOf(sc, read).label)?.type ?? read) : read;
  const label = way ? (sc.labels[way] ?? way) : type ? eventOf(sc, type).label : (chosen?.label ?? "");
  const people = who.length ? who : group ? sc.cast.filter((c) => c.group === group).map((c) => c.name) : [];
  const units: Unit[] = group && !who.length ? [{ name: group, group: true, people }] : unitsOf(people, sc, new Set());
  // Someone has it tonight already: another beside them, or instead of them. The same person: it's here.
  const here = tonight.filter((x) => !!type && x.type.toLowerCase() === type.toLowerCase());
  const had = new Set(here.flatMap((x) => x.units.flatMap((u) => u.people)));
  const already = people.length > 0 && people.every((n) => had.has(n));
  const winner = !!type && (eventOf(sc, type).outcome || !!way) && here.length > 0 && !already;
  const old = whoOf(here.flatMap((x) => x.units), call);

  if (!chosen && any)
    return (
      <div data-read="what" className="flex flex-col gap-3">
        {units.length > 0 && <h3 className="type-head">What did {whoOf(units, call, 3)} do?</h3>}
        <PickMoment ctx={ctx} except="" exits onPick={(t) => setChosen(choiceOf(t, sc))} onNone={onTell} />
      </div>
    );
  if (!chosen)
    return (
      <div data-read={r.kind} className="flex flex-col gap-2">
        <h3 className="type-head">Which was it?</h3>
        <div className="flex flex-col overflow-hidden rounded-[4px] bg-secondary">
          {choices.map((c, i) => (
            <button key={c.entry + c.label} type="button" data-choice={c.entry} onClick={() => setChosen(c)} className={`nd-press type-row flex min-h-[52px] items-center px-3.5 py-1.5 text-left ${i ? "border-t border-border" : ""}`}>
              {c.label}
            </button>
          ))}
          <button type="button" data-something-else onClick={() => setAny(true)} className="nd-press type-row flex min-h-[52px] items-center border-t border-border px-3.5 text-left text-muted-foreground">
            Something else
          </button>
        </div>
      </div>
    );
  if (!people.length)
    return (
      <div data-read="who" className="flex flex-col gap-3">
        <h3 className="type-head">{label}: who?</h3>
        <PickWho ctx={ctx} groups={chosen.how.as === "group"} except={[]} onPick={(u) => setWho(u.people)} />
      </div>
    );
  if (already)
    return (
      <div data-already className="flex items-center gap-3 rounded-[4px] bg-secondary p-2.5">
        <Faces units={units} ctx={ctx} size={56} on="var(--secondary)" />
        <span className="min-w-0 flex-1">
          <b className="type-head block">{whoOf(units, call, 3)}</b>
          <small className="type-sub block text-muted-foreground">{label}</small>
          <small className="type-small mt-1 flex items-center gap-1.5">
            <Check className="size-4" aria-hidden /> Here already
          </small>
        </span>
      </div>
    );
  const fix: Fix = {
    verb: winner && replace ? "person" : "add",
    type: type!,
    label,
    takes: winner && replace ? here.flatMap((x) => storedIn(x)) : [],
    puts: units.flatMap((u) => u.people.filter((n) => !had.has(n)).map((name) => ({ name, type: type!, ...(u.group ? { as: u.name } : {}) }))),
    from: winner && replace ? here.flatMap((x) => x.units) : [],
    to: units,
  };
  /** Read wrong: who, where that was asked; else what. */
  const change = () => {
    setReplace(null);
    setSwapped(null);
    if (r.kind === "who") return setWho([]);
    setChosen(null);
    setAny(true);
  };
  const linkOk = !link.trim() || /^https?:\/\//i.test(link.trim());
  return (
    <div data-read="sure" className="flex flex-col gap-4">
      <div className="flex items-center gap-3 rounded-[4px] bg-secondary p-2.5">
        <Faces units={units} ctx={ctx} size={56} on="var(--secondary)" />
        <span className="min-w-0 flex-1">
          <b className="type-head block">{whoOf(units, call, 3)}</b>
          <small className="type-sub block text-muted-foreground">{label}</small>
        </span>
        <button type="button" data-change-who onClick={change} className="nd-press h-11 px-2 text-row font-bold underline decoration-input underline-offset-4">
          Change
        </button>
      </div>
      {winner && (
        <div data-add-or-replace className="grid grid-cols-2 gap-px overflow-hidden rounded-[4px] bg-border">
          {([[false, `As well as ${old}`], [true, `Instead of ${old}`]] as [boolean, string][]).map(([v, big]) => (
            <button key={big} type="button" data-replace={String(v)} aria-pressed={replace === v} onClick={() => setReplace(v)} className={`nd-press type-row min-h-[60px] px-3 text-left font-bold leading-tight ${replace === v ? "chosen" : "bg-secondary"}`} style={replace === v ? { background: "color-mix(in oklab, var(--foreground) 14%, var(--card))" } : undefined}>
              {big}
            </button>
          ))}
        </div>
      )}
      {(!winner || replace !== null) && (
        <>
          <LinkField value={link} onChange={setLink} />
          {linkOk && <Outcome key={String(replace)} ctx={ctx} fix={swapped ?? fix} faces={false} extra={{ link: link.trim() || undefined }} onFix={setSwapped} onDone={onDone} />}
        </>
      )}
    </div>
  );
}

/** Add's sheet, wherever it was opened from. */
export function AddHost({ ctx }: { ctx: Ctx }) {
  const { add, addType, closeAdd } = useFixing();
  return add === null ? null : <AddSheet ctx={ctx} seed={add} type={addType} onClose={closeAdd} />;
}
