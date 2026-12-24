import type { ReactNode } from "react";

// Something that happened, or is asked of you, as a row (docs/design-round/look-couch-spec.md): the bell's, a planned night's on Tonight, and what a
// friend will get before a watch along goes to them (couch/watch-plans.tsx), so the three can't look like different things.

/** The row's look alone: what's on it at the left, its two lines, what's at its end or under it. Plan a watch along shows a friend's with it. */
export function NoteLook({ mark, title, line, end, under, quiet }: { mark: ReactNode; title: ReactNode; line?: ReactNode; end?: ReactNode; under?: ReactNode; quiet?: boolean }) {
  return (
    <span className="flex w-full items-start gap-3 py-3">
      <span className="flex-none">{mark}</span>
      <span className="min-w-0 flex-1 self-center">
        <span className={`type-row block ${quiet ? "text-foreground/80" : ""}`}>{title}</span>
        {line && <span className="type-small mt-0.5 block text-pretty text-muted-foreground">{line}</span>}
        {under}
      </span>
      {end && <span className="flex-none self-center">{end}</span>}
    </span>
  );
}
