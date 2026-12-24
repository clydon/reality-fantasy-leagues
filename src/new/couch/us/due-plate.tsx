"use client";

import type { ReactNode } from "react";
import { Btn } from "../../ui/parts";

/** What's due, at the head of a Games tab (docs/design-round/league-games-spec.md, 5; the same plate a show's strip opens into, show/strip.tsx ToDo): which
 *  week on its tag, what there is to do and until when, then the page's one yellow, which says the move. Nothing left to do, it stays as the way back to
 *  it, its button an outline. `then`: what follows it, in words. */
export function DuePlate({ tag, head, line, go, done = false, then, data }: { tag: string; head: ReactNode; line?: ReactNode; go: { label: string; onGo: () => void } | { label: string; /** A tap that saves something before it goes: waited for, once (ui/busy.tsx). */ action: () => unknown }; /** Nothing left of it: a way back, not a move. */ done?: boolean; then?: ReactNode; data?: string }) {
  return (
    <section className="pt-3" data-due-plate={data ?? ""} data-done={done || undefined}>
      <div className="overflow-hidden rounded-[3px] bg-plate pb-3 text-plate-foreground shadow-plate">
        <div className="flex min-h-[44px] items-stretch">
          <span className="type-caption -mr-[13px] flex flex-none items-center whitespace-nowrap bg-background pl-[11px] pr-[22px] text-row tracking-[0.04em] text-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_13px)_100%,0_100%)]">{tag}</span>
          <span className="flex min-w-0 flex-1 flex-col justify-center py-2.5 pl-5 pr-3">
            <b data-due-head className="type-row block text-pretty leading-tight">
              {head}
            </b>
            {line && (
              <span data-due-line className="mt-0.5 block text-pretty text-detail leading-tight text-plate-muted">
                {line}
              </span>
            )}
          </span>
        </div>
        <div className="px-3 pt-2.5">
          <Btn tone={done ? "optional" : "must"} wide data-due-go {...("action" in go ? { action: go.action } : { onClick: go.onGo })}>
            {go.label}
          </Btn>
          {then && (
            <p data-due-then className="mt-2.5 text-pretty text-body-small text-plate-muted">
              {then}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
