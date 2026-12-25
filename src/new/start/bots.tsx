"use client";

// The bots beside you in a game nobody's made yet (board.tsx): how many, and how good they are. (In a game that's running each is somebody in it: manage/person.tsx.)
import * as C from "@/lib/game/start-gallery/index.js";
import { LEVEL_WORDS, type BotLevel } from "@/lib/game/computer-players";
import type { Making } from "@/lib/game/start-board";
import { Sheet } from "../ui/sheet";
import { Frame, Label, Levers, Picks, Stepped } from "../manage/board/controls";
import { TakeOut } from "../manage/board/sheets";

const LEVELS: BotLevel[] = ["easy", "normal", "sharp"];
type Bots = NonNullable<Making["bots"]>;

export const BotSettings = ({ bots, onChange, onClose }: { bots: Bots; onChange: (b: Bots | null) => void; onClose: () => void }) => (
  <Sheet open done onOpenChange={(o) => !o && onClose()} title={bots.n === 1 ? "A bot" : "Bots"}>
    <div data-bots-beside className="flex flex-col">
      <Levers>
        <Frame data="bots.n">
          <Label>How many</Label>
          <Stepped n={bots.n} min={1} max={C.MAX_BOTS} what="How many" onSet={(n) => onChange({ ...bots, n })} />
        </Frame>
        <Frame tall data="bots.level">
          <Label>How good</Label>
          <div className="mt-2.5"><Picks name="How good" on={bots.level} onPick={(level) => onChange({ ...bots, level })} options={LEVELS.map((v) => ({ v, data: v, says: LEVEL_WORDS[v] }))} /></div>
        </Frame>
      </Levers>
      <TakeOut onClick={() => onChange(null)} />
    </div>
  </Sheet>
);
