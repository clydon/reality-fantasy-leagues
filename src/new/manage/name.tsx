"use client";

// What a game's called, changed from the pencil beside it on its settings (board/view.tsx Head).
import { useState } from "react";
import { manageApi } from "../settings/api";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";

/** `after`: read again, once it's in. */
export function NameSheet({ leagueId, name: was, after, onClose }: { leagueId: string; name: string; after: () => Promise<unknown>; onClose: () => void }) {
  const [name, setName] = useState(was);
  const clean = name.trim().replace(/\s+/g, " ");
  const save = async (to: string, from: string | null) => {
    await manageApi.rename(leagueId, to);
    await after();
    onClose();
    toast(from ? `It’s ${to} now` : `Back to ${to}`, from ? { undo: () => void save(from, null).catch((e) => toast.quiet((e as Error).message)) } : undefined);
  };
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title="Its name">
      <form data-rename onSubmit={(e) => e.preventDefault()} className="flex items-center gap-2 pb-2">
        <input aria-label="The game’s name" value={name} maxLength={40} autoFocus onChange={(e) => setName(e.target.value)} className="h-12 min-w-0 flex-1 rounded-[3px] bg-secondary px-3.5 text-body font-semibold outline-1 -outline-offset-1 outline-input focus-visible:outline-2 focus-visible:outline-ring" />
        <Btn type="submit" tone="must" className="!h-12 flex-none" disabled={!clean || clean === was} action={() => save(clean, was)}>Save</Btn>
      </form>
    </Sheet>
  );
}
