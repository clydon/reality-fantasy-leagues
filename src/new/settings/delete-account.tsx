"use client";

import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { forgetAll } from "@/lib/auth-client";
import type { MyEnd } from "@/lib/server/my-account";
import { useAction } from "../ui/busy";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { Field } from "../welcome/account";
import { PasswordField } from "../welcome/password-field";

// Delete my account (Settings, Account; server/my-account.ts): what goes, what stays and who runs what you ran, read off the account itself; then your password, or your username where there's none; and then
// it's gone, and it says so. No hold and no second question: typing the password is the one that counts. /privacy says the same of what goes and stays.

const list = (a: string[]) => (a.length < 2 ? (a[0] ?? "") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
const some = (a: string[]) => (a.length > 3 ? `${a.slice(0, 2).join(", ")} and ${a.length - 2} more` : list(a));

const Says = ({ title, of, data }: { title: string; of: ReactNode[]; data: string }) => (
  <section data-end={data} className="rounded-[4px] bg-card px-3.5 py-3">
    <h3 className="text-row font-bold">{title}</h3>
    <ul className="mt-1.5 flex list-disc flex-col gap-1 pl-5 type-sub leading-snug text-foreground/85 marker:text-muted-foreground">
      {of.map((x, i) => (
        <li key={i} className="[overflow-wrap:anywhere]">
          {x}
        </li>
      ))}
    </ul>
  </section>
);

export function DeleteAccountSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [done, setDone] = useState<{ finishing: boolean } | null>(null);
  // Out of the app however it's shut: there's nobody signed in behind it.
  const leave = () => window.location.replace("/");
  return (
    <Sheet open={open} onOpenChange={(o) => (done ? leave() : onOpenChange(o))} title={done ? "Your account is deleted" : "Delete your account?"} subtitle={done ? undefined : "This can’t be undone"}>
      {done ? (
        <div data-end-done className="flex flex-col gap-4 pb-1">
          <p className="type-body">{done.finishing ? "You’re signed out, and the last of it will be deleted within a day." : "You’re signed out. Thanks for playing."}</p>
          <Btn tone="ink" wide onClick={leave}>
            Done
          </Btn>
        </div>
      ) : (
        open && <End onDone={setDone} onKeep={() => onOpenChange(false)} />
      )}
    </Sheet>
  );
}

function End({ onDone, onKeep }: { onDone: (d: { finishing: boolean }) => void; onKeep: () => void }) {
  const { data: e, isError } = useQuery({
    queryKey: ["my-end"],
    queryFn: async (): Promise<MyEnd> => {
      const r = await fetch("/api/me/account");
      if (!r.ok) throw new Error(String(r.status));
      return (await r.json()) as MyEnd;
    },
    staleTime: 0,
    gcTime: 0,
  });
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { state, run } = useAction();
  if (isError) return <p className="pb-2 type-body">Couldn’t load this. Close it and try again.</p>;
  if (!e) return <div aria-busy className="h-[340px] animate-pulse rounded-[4px] bg-card motion-reduce:animate-none" />;
  const go = async () => {
    setError(null);
    const res = await fetch("/api/me/account", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify(e.proof === "password" ? { password: typed } : { code: typed }) }).catch(() => null);
    const out = ((await res?.json().catch(() => null)) ?? {}) as { error?: string; finishing?: boolean };
    if (!res?.ok) return setError(out.error ?? "Couldn’t reach the server. Try again.");
    onDone({ finishing: !!out.finishing });
    await forgetAll();
  };
  const busy = state !== "idle";
  return (
    <form
      data-delete-account
      noValidate
      className="flex flex-col gap-3 pb-1"
      onSubmit={(ev) => {
        ev.preventDefault();
        // (Every game they're in is written, one at a time.)
        if (typed) void run(go, { quiet: true, timeoutMs: 120_000 });
      }}
    >
      <Says
        data="goes"
        title="What’s deleted"
        of={["Your name, email, password and photo", "Your shows, progress, settings and visits", ...(e.alone.length ? [`${some(e.alone)}, which only you play`] : [])]}
      />
      <Says
        data="stays"
        title="What stays"
        of={["Messages you wrote to a couch, with your name", ...(e.stays ? [`Your team in ${e.stays === 1 ? "a game" : `${e.stays} games`} other people play, with your name`] : [])]}
      />
      {(e.next.length > 0 || e.couches.length > 0) && (
        <Says
          data="next"
          title="Who takes over"
          of={[...e.next.map((n) => `${n.name} will run ${some(n.games)}`), ...(e.couches.length ? [`${some(e.couches)} ${e.couches.length === 1 ? "passes" : "pass"} to someone else on ${e.couches.length === 1 ? "it" : "them"}`] : [])]}
        />
      )}
      <div className="mt-1">
        {e.proof === "password" ? (
          <PasswordField id="end-password" label="Your password" busy={busy} autoComplete="current-password" value={typed} onChange={(ev) => (setTyped(ev.target.value), setError(null))} says={error} />
        ) : (
          <Field id="end-name" label={`Type ${e.name} to delete it`} value={typed} disabled={busy} onChange={(ev) => (setTyped(ev.target.value), setError(null))} autoComplete="off" autoCapitalize="none" spellCheck={false} says={error} />
        )}
      </div>
      <Btn type="submit" wide data-end-go className="text-live" disabled={!typed || busy} aria-busy={state === "busy" || undefined}>
        {busy ? "Deleting" : "Delete my account"}
      </Btn>
      <Btn wide data-end-keep disabled={busy} onClick={onKeep}>
        Keep my account
      </Btn>
    </form>
  );
}
