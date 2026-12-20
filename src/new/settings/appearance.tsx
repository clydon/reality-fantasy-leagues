"use client";

import type { Theme } from "@/lib/appearance";
import { profileApi, useAfterTheme, type Profile } from "../data";
import { showTheme, themeNow, useTheme } from "../appearance";
import { toast } from "../ui/toast";
import { Group, Segmented } from "./controls";

// Appearance on Your settings (piece 5; docs/PLAN-new-design.md step 15 part 4, settings Round 1's C12 before it): one control, so
// shown, not folded: Dark · Light · Same as phone, side by side, Dark preset (the looks are Night and Studio in DESIGN.md; on
// screen they're plain words). Its panel doesn't repeat its heading (PFD R16). Per account: a tap draws it at once on this phone
// (appearance.tsx: the cookie, the page, the bars) and saves it, so your other phones follow on their next visit; Undo puts the last
// one back.

const THEMES: { id: Theme; title: string }[] = [
  { id: "night", title: "Dark" },
  { id: "studio", title: "Light" },
  { id: "phone", title: "Same as phone" },
];

export function AppearanceGroup({ p }: { p: Profile | undefined }) {
  const theme = useTheme();
  const after = useAfterTheme();

  const pick = async (t: Theme, undo = true) => {
    const before = themeNow();
    if (t === before) return;
    showTheme(t);
    try {
      after(await profileApi.save({ theme: t }));
      const label = THEMES.find((x) => x.id === t)!.title;
      toast(`Appearance: ${label}`, undo ? { undo: () => pick(before, false) } : {});
    } catch (e) {
      showTheme(before);
      toast.quiet((e as Error).message);
    }
  };

  return (
    <Group id="appearance" title="Appearance">
      {/* The choice is its own connected panel: three across the page's full width, so "Same as phone" fits whole at 390. */}
      <div data-settings-appearance data-theme-on={theme}>
        <Segmented<Theme> label="Appearance" options={THEMES} value={theme} disabled={!p} attrs={(id) => ({ "data-choice": `theme-${id}` })} onPick={(t) => void pick(t)} />
      </div>
    </Group>
  );
}
