"use client";

/**
 * A game's place at a glance (docs/design-round/l1-views-shape.md, "The place chip"): the composer's chip form (modules.ts) drawn one way
 * on every view that names a game. A place ("2nd") in `type-num` 24 in the ink; a number with its unit ("2 lives") with the unit small and
 * muted after it; a word ("Out", "Up 3") in `type-num` 20, "Out" muted. Your won finish in green. Never yellow. A shared place says so
 * small and muted before it ("Tied 1st": lane 6 part 35, the main session's "Tied 1st with Alex"; the chip said "1st" over a row
 * naming who shares it, the fact beside it now names only who). `form` null: its seats haven't loaded, a quiet block holds its place,
 * never a guess. `roll`: the numeral rolls in once (after a reveal).
 */
export function PlaceChip({ form, tone = "ink", roll = false }: { form: string | null; tone?: "ink" | "good" | "muted" | "danger"; roll?: boolean }) {
  if (form == null) return <span aria-hidden data-place-chip="" className="block h-[22px] w-[34px] rounded-[2px] bg-secondary" />;
  const tied = /^Tied (?=\d)/.test(form.trim());
  const m = /^(\d+(?:\.\d+)?)(st|nd|rd|th)?(?: (.+))?$/.exec(form.trim().replace(/^Tied /, ""));
  // "muted": a finish in the Games sheet's Archive (lane 7 part 6), quiet beside the games still playing.
  // "danger": what can still be lost ("At risk", "1 life"), in Live Red as Home's row has it (part 13).
  const ink = tone === "good" ? "text-good" : tone === "danger" ? "text-live" : tone === "muted" ? "text-muted-foreground" : "text-foreground";
  if (!m)
    return (
      <b aria-hidden data-place-chip={form} className={`type-num block min-w-11 whitespace-nowrap text-right text-num leading-none ${form === "Out" ? "text-muted-foreground" : ink} ${roll ? "count-roll" : ""}`}>
        {form}
      </b>
    );
  return (
    <span aria-hidden data-place-chip={form} className="flex min-w-11 items-baseline justify-end gap-1 whitespace-nowrap">
      {tied && <small className="text-badge font-bold text-muted-foreground">Tied</small>}
      <b className={`type-num text-num leading-none ${ink} ${roll ? "count-roll" : ""}`}>
        {m[1]}
        {m[2] ?? ""}
      </b>
      {m[3] && <small className="text-badge font-bold text-muted-foreground">{m[3]}</small>}
    </span>
  );
}
