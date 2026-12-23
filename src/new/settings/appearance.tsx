"use client";

import type { Theme } from "@/lib/appearance";
import { profileApi, useAfterHub, useAfterTheme, useHome, type Profile } from "../data";
import { showTheme, themeNow, useTheme } from "../appearance";
import { toast } from "../ui/toast";
import { useMe } from "../session";
import { Group, Panel, Segmented, SwitchRow } from "./controls";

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

  // Channels, the new Home (docs/PLAN-hub.md): each person's own switch while it's being lived with; it goes with today's Home.
  const home = useHome().data;
  const me = useMe();
  const channels = (home ? home.user.hub : me.hub) === "channels";
  const afterHub = useAfterHub();
  const pickHub = async (on: boolean, undo = true) => {
    const to = on ? ("channels" as const) : null;
    afterHub(to);
    try {
      await profileApi.save({ hub: to });
      // Again, once it's saved: a home read that was on its way when it was tapped has come back since with the one before.
      afterHub(to, true);
      toast(on ? "Home shows one show at a time" : "Home is back as it was", undo ? { undo: () => pickHub(!on, false) } : {});
    } catch (e) {
      afterHub(on ? null : "channels");
      toast.quiet((e as Error).message);
    }
  };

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
      <Panel data="hub" className="mt-2.5">
        <SwitchRow on={channels} title="The new Home" line="One show at a time, on the whole screen. Switch back any time" data="hub" disabled={!home} onChange={(on) => void pickHub(on)} />
      </Panel>
    </Group>
  );
}
