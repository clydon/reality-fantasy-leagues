"use client";

/**
 * A game's place at a glance (docs/design-round/l1-views-shape.md, "The place chip"): the composer's chip form (modules.ts) drawn one way
 * on every view that names a game. A place ("2nd") in `type-num` 24 in the ink; a number with its unit ("2 lives") with the unit small and
 * muted after it; a word ("Out", "Up 3") in `type-num` 20, "Out" muted. Your won finish in green. Never yellow, never "tied" above it
 * (the fact beside it says so). `form` null: its seats haven't loaded, a quiet block holds its place, never a guess. `roll`: the numeral
 * rolls in once (after a reveal).
 */
export function PlaceChip({ form, tone = "ink", roll = false }: { form: string | null; tone?: "ink" | "good"; roll?: boolean }) {
  if (form == null) return <span aria-hidden data-place-chip="" className="block h-[22px] w-[34px] rounded-[2px] bg-secondary" />;
  const m = /^(\d+(?:\.\d+)?)(st|nd|rd|th)?(?: (.+))?$/.exec(form.trim());
  const ink = tone === "good" ? "text-good" : "text-foreground";
  if (!m)
    return (
      <b aria-hidden data-place-chip={form} className={`type-num block min-w-11 whitespace-nowrap text-right text-[20px] leading-none ${form === "Out" ? "text-muted-foreground" : ink} ${roll ? "count-roll" : ""}`}>
        {form}
      </b>
    );
  return (
    <span aria-hidden data-place-chip={form} className="flex min-w-11 items-baseline justify-end gap-1 whitespace-nowrap">
      <b className={`type-num text-[24px] leading-none ${ink} ${roll ? "count-roll" : ""}`}>
        {m[1]}
        {m[2] ?? ""}
      </b>
      {m[3] && <small className="text-[11px] font-bold text-muted-foreground">{m[3]}</small>}
    </span>
  );
}
